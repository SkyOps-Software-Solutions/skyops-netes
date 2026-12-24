import crypto from 'crypto';
import {
  IntegrationAuthMethod,
  IntegrationCredentialReference,
  IntegrationProviderId
} from '../../src/types/integrations';
import { IPersistenceStore } from '../persistence/types';
import { IntegrationValidationError } from './types';

/**
 * CredentialVaultService isolates all integration secret material from
 * IntegrationConnection metadata and browser APIs.
 *
 * Security invariants:
 * - Secrets are encrypted at rest via AES-256-GCM before persisting IntegrationCredentialReference.
 * - Plaintext tokens, passwords, and API keys are NEVER written to Firestore or returned in DTOs.
 * - Organization ID is bound into AES-GCM Additional Authenticated Data (AAD) so ciphertext
 *   cannot be transplanted across tenants or connections.
 */
export class CredentialVaultService {
  constructor(private readonly getStore: () => IPersistenceStore) {}

  private resolveEncryptionKey(): Buffer {
    const rawKey =
      process.env.SKYOPS_INTEGRATION_ENCRYPTION_KEY ||
      process.env.SKYOPS_AGENT_TOKEN_ENCRYPTION_KEY;

    if (!rawKey || rawKey.trim().length < 16) {
      if (process.env.NODE_ENV === 'production') {
        throw new IntegrationValidationError(
          'Integration encryption key (SKYOPS_INTEGRATION_ENCRYPTION_KEY) is not configured on the server.',
          500,
          'ENCRYPTION_KEY_MISSING'
        );
      }
      const devMaterial = `${process.env.FIREBASE_PROJECT_ID || 'skyops'}:${process.pid}:dev-integration-vault`;
      return crypto.createHash('sha256').update(devMaterial).digest();
    }

    return crypto.createHash('sha256').update(rawKey.trim()).digest();
  }

  private encryptPayload(
    orgId: string,
    connectionId: string,
    payload: Record<string, unknown>
  ): { ciphertext: string; fingerprint: string } {
    const serialized = JSON.stringify(payload || {});
    const iv = crypto.randomBytes(12);
    const key = this.resolveEncryptionKey();
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(Buffer.from(`${orgId}:${connectionId}`, 'utf8'));
    const encrypted = Buffer.concat([cipher.update(serialized, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    const ciphertext = `${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
    const fingerprint = crypto.createHash('sha256').update(serialized).digest('hex').slice(0, 16);
    return { ciphertext, fingerprint };
  }

  private decryptPayload(
    orgId: string,
    connectionId: string,
    ciphertext: string
  ): Record<string, unknown> {
    const parts = (ciphertext || '').split('.');
    if (parts.length !== 3) {
      throw new IntegrationValidationError('Malformed integration credential ciphertext', 500, 'CORRUPT_CREDENTIAL_REF');
    }
    const [ivB64, tagB64, encB64] = parts;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      this.resolveEncryptionKey(),
      Buffer.from(ivB64, 'base64url')
    );
    decipher.setAAD(Buffer.from(`${orgId}:${connectionId}`, 'utf8'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encB64, 'base64url')),
      decipher.final()
    ]).toString('utf8');
    return JSON.parse(decrypted) as Record<string, unknown>;
  }

  public async createCredentialRef(params: {
    orgId: string;
    connectionId: string;
    provider: IntegrationProviderId;
    authMethod: IntegrationAuthMethod;
    scopes: string[];
    credentials: Record<string, unknown>;
    externalSecretResource?: string;
  }): Promise<IntegrationCredentialReference> {
    const id = `cred_${crypto.randomBytes(12).toString('hex')}`;
    const { ciphertext, fingerprint } = this.encryptPayload(
      params.orgId,
      params.connectionId,
      params.credentials
    );
    const now = Date.now();
    const record: IntegrationCredentialReference = {
      id,
      orgId: params.orgId,
      connectionId: params.connectionId,
      provider: params.provider,
      authMethod: params.authMethod,
      secretBackend: params.externalSecretResource ? 'GCP_SECRET_MANAGER' : 'AES256_GCM_ENVELOPE',
      keyVersion: 1,
      ciphertext,
      secretFingerprint: fingerprint,
      externalSecretResource: params.externalSecretResource,
      scopes: [...params.scopes],
      status: 'ACTIVE',
      createdAt: now
    };
    await this.getStore().saveIntegrationCredentialRef(record);
    return record;
  }

  public async rotateCredentialRef(params: {
    orgId: string;
    connectionId: string;
    credRefId: string;
    newCredentials: Record<string, unknown>;
    scopes?: string[];
  }): Promise<IntegrationCredentialReference> {
    const store = this.getStore();
    const existing = await store.getIntegrationCredentialRef(params.credRefId, params.orgId);
    if (!existing || existing.connectionId !== params.connectionId || existing.orgId !== params.orgId) {
      throw new IntegrationValidationError('Credential reference not found for organization', 404, 'CREDENTIAL_NOT_FOUND');
    }

    const { ciphertext, fingerprint } = this.encryptPayload(
      params.orgId,
      params.connectionId,
      params.newCredentials
    );
    const now = Date.now();
    const updated: IntegrationCredentialReference = {
      ...existing,
      ciphertext,
      secretFingerprint: fingerprint,
      keyVersion: (existing.keyVersion || 1) + 1,
      scopes: params.scopes ? [...params.scopes] : existing.scopes,
      status: 'ACTIVE',
      rotatedAt: now,
      revokedAt: undefined
    };
    await store.saveIntegrationCredentialRef(updated);
    return updated;
  }

  public async revokeCredentialRef(orgId: string, credRefId: string): Promise<void> {
    const store = this.getStore();
    const existing = await store.getIntegrationCredentialRef(credRefId, orgId);
    if (!existing || existing.orgId !== orgId) return;
    const now = Date.now();
    await store.saveIntegrationCredentialRef({
      ...existing,
      ciphertext: '',
      status: 'REVOKED',
      revokedAt: now
    });
  }

  public async deleteCredentialRef(orgId: string, credRefId: string): Promise<boolean> {
    return this.getStore().deleteIntegrationCredentialRef(credRefId, orgId);
  }

  public async resolveCredentials(
    orgId: string,
    connectionId: string,
    credRefId?: string
  ): Promise<Record<string, unknown>> {
    if (!credRefId) return {};
    const ref = await this.getStore().getIntegrationCredentialRef(credRefId, orgId);
    if (!ref || ref.orgId !== orgId || ref.connectionId !== connectionId) {
      throw new IntegrationValidationError('Credential reference not found', 404, 'CREDENTIAL_NOT_FOUND');
    }
    if (ref.status === 'REVOKED' || !ref.ciphertext) {
      throw new IntegrationValidationError('Integration credentials have been revoked', 403, 'CREDENTIALS_REVOKED');
    }
    return this.decryptPayload(orgId, connectionId, ref.ciphertext);
  }
}
