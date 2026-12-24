import crypto from 'crypto';
import {
  IntegrationAuthMethod,
  IntegrationCollectorMode,
  IntegrationConnection,
  IntegrationProviderCatalogItem,
  IntegrationProviderId,
  IntegrationResource,
  IntegrationResourceRelationship,
  IntegrationSyncState
} from '../../src/types/integrations';
import { auditService } from '../audit';
import { getPersistenceStore } from '../persistence/index';
import { IPersistenceStore } from '../persistence/types';
import { INTEGRATION_CATALOG, INTEGRATION_CATEGORIES, getCatalogItem } from './catalog';
import { createDefaultConnectorRegistry } from './connectors/baseConnector';
import { CredentialVaultService } from './credentialVault';
import {
  CollectorTransportConfig,
  IIntegrationConnector,
  IntegrationValidationError,
  ProviderNotImplementedError
} from './types';

export interface IntegrationActor {
  id: string;
  name: string;
  email?: string;
}

export interface ConnectIntegrationInput {
  provider: IntegrationProviderId;
  displayName: string;
  authMethod: IntegrationAuthMethod;
  accountId: string;
  accountName: string;
  connectedOrganization?: string;
  scopes?: string[];
  credentials: Record<string, unknown>;
  collectorMode?: IntegrationCollectorMode;
  collectorEndpoint?: string;
  linkedClusterId?: string;
  environment?: 'production' | 'staging' | 'development';
}

const SENSITIVE_KEY_PATTERN = /(token|secret|password|apikey|api_key|privatekey|private_key|ciphertext|credentialpayload)/i;

/**
 * Strips any accidental sensitive properties from outgoing IntegrationConnection DTOs.
 */
export function sanitizeIntegrationConnection(conn: IntegrationConnection & Record<string, any>): IntegrationConnection {
  const clean: Record<string, any> = {};
  for (const [key, val] of Object.entries(conn)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    clean[key] = val;
  }
  return clean as IntegrationConnection;
}

export class IntegrationManager {
  private readonly connectors: Map<IntegrationProviderId, IIntegrationConnector>;
  private readonly vault: CredentialVaultService;
  private readonly persistenceOverride?: IPersistenceStore;

  constructor(options?: {
    persistence?: IPersistenceStore;
    connectors?: Map<IntegrationProviderId, IIntegrationConnector>;
  }) {
    this.persistenceOverride = options?.persistence;
    this.connectors = options?.connectors || createDefaultConnectorRegistry();
    this.vault = new CredentialVaultService(() => this.getPersistence());
  }

  private getPersistence(): IPersistenceStore {
    return this.persistenceOverride || getPersistenceStore();
  }

  public registerConnector(connector: IIntegrationConnector): void {
    this.connectors.set(connector.provider, connector);
  }

  public getConnector(provider: IntegrationProviderId): IIntegrationConnector | undefined {
    return this.connectors.get(provider);
  }

  public getCatalog(): {
    categories: typeof INTEGRATION_CATEGORIES;
    providers: IntegrationProviderCatalogItem[];
  } {
    const providers = INTEGRATION_CATALOG.map((item) => {
      const registered = this.connectors.get(item.id);
      const isImplemented = Boolean(registered?.isImplemented);
      return {
        ...item,
        availability: isImplemented ? ('AVAILABLE' as const) : ('PLANNED' as const),
        availabilityMessage: isImplemented
          ? `${item.name} connector is active and ready.`
          : item.availabilityMessage
      };
    });

    return {
      categories: INTEGRATION_CATEGORIES,
      providers
    };
  }

  public async listConnections(orgId: string): Promise<IntegrationConnection[]> {
    if (!orgId) {
      throw new IntegrationValidationError('Organization ID is required', 400, 'MISSING_ORG_ID');
    }
    const connections = await this.getPersistence().listIntegrationConnections(orgId);
    return connections.filter((c) => c.orgId === orgId).map((c) => sanitizeIntegrationConnection(c));
  }

  public async getConnection(orgId: string, connectionId: string): Promise<IntegrationConnection | null> {
    if (!orgId || !connectionId) return null;
    const conn = await this.getPersistence().getIntegrationConnection(connectionId, orgId);
    if (!conn || conn.orgId !== orgId) return null;
    return sanitizeIntegrationConnection(conn);
  }

  public async getSyncState(orgId: string, connectionId: string): Promise<IntegrationSyncState | null> {
    const conn = await this.getConnection(orgId, connectionId);
    if (!conn) return null;
    const state = await this.getPersistence().getIntegrationSyncState(connectionId, orgId);
    if (!state || state.orgId !== orgId) return null;
    return { ...state };
  }

  public async listResources(orgId: string, connectionId?: string): Promise<IntegrationResource[]> {
    if (!orgId) return [];
    const items = await this.getPersistence().listIntegrationResources(orgId, connectionId);
    return items.filter((r) => r.orgId === orgId);
  }

  public async listRelationships(orgId: string): Promise<IntegrationResourceRelationship[]> {
    if (!orgId) return [];
    const items = await this.getPersistence().listResourceRelationships(orgId);
    return items.filter((r) => r.orgId === orgId);
  }

  public async connectIntegration(
    orgId: string,
    actor: IntegrationActor,
    input: ConnectIntegrationInput
  ): Promise<IntegrationConnection> {
    const catalogItem = getCatalogItem(input.provider);
    if (!catalogItem) {
      throw new IntegrationValidationError(`Unknown integration provider '${input.provider}'`, 400, 'UNKNOWN_PROVIDER');
    }

    const connector = this.connectors.get(input.provider);
    if (!connector || !connector.isImplemented) {
      auditService.record({
        orgId,
        actorId: actor.id,
        actorName: actor.name,
        actorType: 'HUMAN',
        action: 'integration.connect_rejected_unimplemented',
        resourceType: 'INTEGRATION',
        resourceId: input.provider,
        result: 'FAILURE',
        details: {
          provider: input.provider,
          reason: 'PROVIDER_NOT_IMPLEMENTED'
        }
      });
      throw new ProviderNotImplementedError(input.provider, catalogItem.availabilityMessage);
    }

    if (!input.credentials || typeof input.credentials !== 'object' || Object.keys(input.credentials).length === 0) {
      throw new IntegrationValidationError('Valid authentication credentials are required to connect.', 400, 'MISSING_CREDENTIALS');
    }

    const collector: CollectorTransportConfig = {
      mode: input.collectorMode || 'CLOUD_API',
      endpointUrl: input.collectorEndpoint
    };

    const scopes = Array.isArray(input.scopes) && input.scopes.length > 0
      ? input.scopes
      : catalogItem.recommendedScopes;

    const authResult = await connector.authenticate({
      orgId,
      provider: input.provider,
      displayName: input.displayName.trim(),
      authMethod: input.authMethod,
      accountId: input.accountId.trim(),
      accountName: input.accountName.trim(),
      connectedOrganization: input.connectedOrganization?.trim(),
      scopes,
      credentials: input.credentials,
      collector,
      linkedClusterId: input.linkedClusterId,
      environment: input.environment
    });

    if (!authResult.verified) {
      auditService.record({
        orgId,
        actorId: actor.id,
        actorName: actor.name,
        actorType: 'HUMAN',
        action: 'integration.connect_failed',
        resourceType: 'INTEGRATION',
        resourceId: input.provider,
        result: 'FAILURE',
        details: {
          provider: input.provider,
          accountId: input.accountId,
          error: authResult.error || 'Authentication verification failed'
        }
      });
      throw new IntegrationValidationError(authResult.error || 'Provider authentication failed', 400, 'AUTH_VERIFICATION_FAILED');
    }

    const now = Date.now();
    const connectionId = `int_${input.provider}_${crypto.randomBytes(6).toString('hex')}`;

    const credRef = await this.vault.createCredentialRef({
      orgId,
      connectionId,
      provider: input.provider,
      authMethod: input.authMethod,
      scopes: authResult.grantedScopes,
      credentials: input.credentials,
      externalSecretResource: authResult.externalSecretResource
    });

    const connection: IntegrationConnection = {
      id: connectionId,
      orgId,
      provider: input.provider,
      category: catalogItem.category,
      displayName: input.displayName.trim(),
      status: 'CONNECTED',
      authMethod: input.authMethod,
      scopes: authResult.grantedScopes,
      accountId: authResult.accountId,
      accountName: authResult.accountName,
      connectedOrganization: authResult.connectedOrganization,
      credentialRefId: credRef.id,
      collectorMode: collector.mode,
      collectorEndpoint: collector.endpointUrl,
      linkedClusterId: input.linkedClusterId,
      environment: input.environment,
      healthStatus: authResult.healthStatus,
      lastSuccessfulSyncAt: now,
      createdBy: actor.id,
      createdAt: now,
      updatedAt: now
    };

    const syncState: IntegrationSyncState = {
      connectionId,
      orgId,
      provider: input.provider,
      status: 'SUCCEEDED',
      lastSyncStartedAt: now,
      lastSuccessfulSyncAt: now,
      discoveredResourceCount: 0,
      updatedAt: now
    };

    await this.getPersistence().saveIntegrationConnection(connection);
    await this.getPersistence().saveIntegrationSyncState(syncState);

    auditService.record({
      orgId,
      actorId: actor.id,
      actorName: actor.name,
      actorType: 'HUMAN',
      action: 'integration.connected',
      resourceType: 'INTEGRATION',
      resourceId: connection.id,
      result: 'SUCCESS',
      details: {
        provider: connection.provider,
        category: connection.category,
        displayName: connection.displayName,
        accountId: connection.accountId,
        authMethod: connection.authMethod,
        scopes: connection.scopes,
        collectorMode: connection.collectorMode
      }
    });

    return sanitizeIntegrationConnection(connection);
  }

  public async disconnectIntegration(
    orgId: string,
    actor: IntegrationActor,
    connectionId: string
  ): Promise<IntegrationConnection> {
    const store = this.getPersistence();
    const existing = await store.getIntegrationConnection(connectionId, orgId);
    if (!existing || existing.orgId !== orgId) {
      throw new IntegrationValidationError('Integration connection not found in active organization', 404, 'CONNECTION_NOT_FOUND');
    }

    const connector = this.connectors.get(existing.provider);
    if (connector?.isImplemented && existing.credentialRefId) {
      try {
        const creds = await this.vault.resolveCredentials(orgId, existing.id, existing.credentialRefId);
        await connector.revokeCredentials(existing, creds);
      } catch {
        // Always continue with local revocation even if upstream credentials already expired
      }
    }

    if (existing.credentialRefId) {
      await this.vault.revokeCredentialRef(orgId, existing.credentialRefId);
    }

    const updated: IntegrationConnection = {
      ...existing,
      status: 'DISCONNECTED',
      healthStatus: 'UNKNOWN',
      updatedAt: Date.now()
    };

    await store.saveIntegrationConnection(updated);

    auditService.record({
      orgId,
      actorId: actor.id,
      actorName: actor.name,
      actorType: 'HUMAN',
      action: 'integration.disconnected',
      resourceType: 'INTEGRATION',
      resourceId: updated.id,
      result: 'SUCCESS',
      details: {
        provider: updated.provider,
        displayName: updated.displayName,
        accountId: updated.accountId
      }
    });

    return sanitizeIntegrationConnection(updated);
  }

  public async reconnectIntegration(
    orgId: string,
    actor: IntegrationActor,
    connectionId: string,
    credentials?: Record<string, unknown>
  ): Promise<IntegrationConnection> {
    const store = this.getPersistence();
    const existing = await store.getIntegrationConnection(connectionId, orgId);
    if (!existing || existing.orgId !== orgId) {
      throw new IntegrationValidationError('Integration connection not found in active organization', 404, 'CONNECTION_NOT_FOUND');
    }

    const connector = this.connectors.get(existing.provider);
    if (!connector || !connector.isImplemented) {
      throw new ProviderNotImplementedError(existing.provider);
    }

    let activeCredentials: Record<string, unknown>;
    if (credentials && Object.keys(credentials).length > 0) {
      activeCredentials = credentials;
      if (existing.credentialRefId) {
        await this.vault.rotateCredentialRef({
          orgId,
          connectionId: existing.id,
          credRefId: existing.credentialRefId,
          newCredentials: credentials
        });
      } else {
        const newRef = await this.vault.createCredentialRef({
          orgId,
          connectionId: existing.id,
          provider: existing.provider,
          authMethod: existing.authMethod,
          scopes: existing.scopes,
          credentials
        });
        existing.credentialRefId = newRef.id;
      }
    } else {
      activeCredentials = await this.vault.resolveCredentials(orgId, existing.id, existing.credentialRefId);
    }

    const validation = await connector.validateConnection(existing, activeCredentials);
    const now = Date.now();
    const updated: IntegrationConnection = {
      ...existing,
      status: validation.valid ? 'CONNECTED' : 'CONNECTION_ERROR',
      healthStatus: validation.healthStatus,
      lastError: validation.valid ? undefined : validation.message || 'Connection validation failed',
      lastSuccessfulSyncAt: validation.valid ? now : existing.lastSuccessfulSyncAt,
      updatedAt: now
    };

    await store.saveIntegrationConnection(updated);

    auditService.record({
      orgId,
      actorId: actor.id,
      actorName: actor.name,
      actorType: 'HUMAN',
      action: 'integration.reconnected',
      resourceType: 'INTEGRATION',
      resourceId: updated.id,
      result: validation.valid ? 'SUCCESS' : 'FAILURE',
      details: {
        provider: updated.provider,
        displayName: updated.displayName,
        healthStatus: updated.healthStatus
      }
    });

    if (!validation.valid) {
      throw new IntegrationValidationError(updated.lastError || 'Failed to reconnect integration', 400, 'RECONNECT_FAILED');
    }

    return sanitizeIntegrationConnection(updated);
  }

  public async rotateCredentials(
    orgId: string,
    actor: IntegrationActor,
    connectionId: string,
    newCredentials: Record<string, unknown>,
    scopes?: string[]
  ): Promise<{ connection: IntegrationConnection; keyVersion: number }> {
    if (!newCredentials || typeof newCredentials !== 'object' || Object.keys(newCredentials).length === 0) {
      throw new IntegrationValidationError('New credentials payload is required for rotation', 400, 'MISSING_CREDENTIALS');
    }

    const store = this.getPersistence();
    const existing = await store.getIntegrationConnection(connectionId, orgId);
    if (!existing || existing.orgId !== orgId) {
      throw new IntegrationValidationError('Integration connection not found in active organization', 404, 'CONNECTION_NOT_FOUND');
    }

    const connector = this.connectors.get(existing.provider);
    if (!connector || !connector.isImplemented) {
      throw new ProviderNotImplementedError(existing.provider);
    }

    const validation = await connector.validateConnection(existing, newCredentials);
    if (!validation.valid) {
      throw new IntegrationValidationError(validation.message || 'New credentials failed validation', 400, 'CREDENTIAL_VALIDATION_FAILED');
    }

    let keyVersion = 1;
    if (existing.credentialRefId) {
      const rotated = await this.vault.rotateCredentialRef({
        orgId,
        connectionId: existing.id,
        credRefId: existing.credentialRefId,
        newCredentials,
        scopes
      });
      keyVersion = rotated.keyVersion;
    } else {
      const created = await this.vault.createCredentialRef({
        orgId,
        connectionId: existing.id,
        provider: existing.provider,
        authMethod: existing.authMethod,
        scopes: scopes || existing.scopes,
        credentials: newCredentials
      });
      existing.credentialRefId = created.id;
      keyVersion = created.keyVersion;
    }

    const now = Date.now();
    const updated: IntegrationConnection = {
      ...existing,
      scopes: scopes || existing.scopes,
      status: 'CONNECTED',
      healthStatus: validation.healthStatus,
      lastError: undefined,
      updatedAt: now
    };
    await store.saveIntegrationConnection(updated);

    auditService.record({
      orgId,
      actorId: actor.id,
      actorName: actor.name,
      actorType: 'HUMAN',
      action: 'integration.credentials_rotated',
      resourceType: 'INTEGRATION',
      resourceId: updated.id,
      result: 'SUCCESS',
      details: {
        provider: updated.provider,
        displayName: updated.displayName,
        keyVersion
      }
    });

    return {
      connection: sanitizeIntegrationConnection(updated),
      keyVersion
    };
  }

  public async deleteConnection(
    orgId: string,
    actor: IntegrationActor,
    connectionId: string
  ): Promise<boolean> {
    const store = this.getPersistence();
    const existing = await store.getIntegrationConnection(connectionId, orgId);
    if (!existing || existing.orgId !== orgId) {
      return false;
    }

    const connector = this.connectors.get(existing.provider);
    if (connector?.isImplemented && existing.credentialRefId) {
      try {
        const creds = await this.vault.resolveCredentials(orgId, existing.id, existing.credentialRefId);
        await connector.revokeCredentials(existing, creds);
      } catch {
        // Safe cleanup
      }
    }

    if (existing.credentialRefId) {
      await this.vault.deleteCredentialRef(orgId, existing.credentialRefId);
    }
    await store.deleteIntegrationResourcesForConnection(connectionId, orgId);
    const deleted = await store.deleteIntegrationConnection(connectionId, orgId);

    if (deleted) {
      auditService.record({
        orgId,
        actorId: actor.id,
        actorName: actor.name,
        actorType: 'HUMAN',
        action: 'integration.deleted',
        resourceType: 'INTEGRATION',
        resourceId: connectionId,
        result: 'SUCCESS',
        details: {
          provider: existing.provider,
          displayName: existing.displayName,
          accountId: existing.accountId
        }
      });
    }

    return deleted;
  }
}

export const integrationManager = new IntegrationManager();
