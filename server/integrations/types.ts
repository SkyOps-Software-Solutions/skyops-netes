import {
  IntegrationAuthMethod,
  IntegrationCategory,
  IntegrationCollectorMode,
  IntegrationConnection,
  IntegrationHealthStatus,
  IntegrationProviderId,
  IntegrationResource,
  IntegrationSyncState
} from '../../src/types/integrations';

export interface CollectorTransportConfig {
  mode: IntegrationCollectorMode;
  collectorId?: string;
  endpointUrl?: string;
  tlsServerName?: string;
}

export interface ConnectorAuthInput {
  orgId: string;
  provider: IntegrationProviderId;
  displayName: string;
  authMethod: IntegrationAuthMethod;
  accountId: string;
  accountName: string;
  connectedOrganization?: string;
  scopes: string[];
  credentials: Record<string, unknown>;
  collector?: CollectorTransportConfig;
  linkedClusterId?: string;
  environment?: 'production' | 'staging' | 'development';
}

export interface ConnectorAuthResult {
  verified: boolean;
  accountId: string;
  accountName: string;
  connectedOrganization?: string;
  grantedScopes: string[];
  healthStatus: IntegrationHealthStatus;
  externalSecretResource?: string;
  error?: string;
}

export interface ConnectorValidationResult {
  valid: boolean;
  healthStatus: IntegrationHealthStatus;
  message?: string;
  checkedAt: number;
}

export interface IntegrationEventRecord {
  id: string;
  provider: IntegrationProviderId;
  connectionId: string;
  eventType: string;
  title: string;
  severity: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
  timestamp: number;
  metadata?: Record<string, unknown>;
}

export interface IntegrationTelemetrySample {
  metricName: string;
  value: number;
  unit?: string;
  timestamp: number;
  labels?: Record<string, string>;
}

export interface ConnectorSyncResult {
  status: 'SUCCEEDED' | 'FAILED';
  discoveredResources: IntegrationResource[];
  eventsCount: number;
  telemetrySamplesCount: number;
  nextCursor?: string;
  syncedAt: number;
  error?: string;
}

export interface ConnectorHealthCheckResult {
  healthStatus: IntegrationHealthStatus;
  latencyMs?: number;
  checkedAt: number;
  message?: string;
}

/**
 * Common modular connector contract implemented by every external DevOps provider.
 * Future provider modules (AWS, GCP, Azure, GitHub, Jenkins, GitLab, Prometheus,
 * Docker, Terraform, etc.) plug into IntegrationManager via this interface without
 * modifying core SkyOps intelligence or dashboard pipelines.
 */
export interface IIntegrationConnector {
  readonly provider: IntegrationProviderId;
  readonly category: IntegrationCategory;
  readonly isImplemented: boolean;

  authenticate(input: ConnectorAuthInput): Promise<ConnectorAuthResult>;
  validateConnection(
    connection: IntegrationConnection,
    secretPayload: Record<string, unknown>
  ): Promise<ConnectorValidationResult>;
  discoverResources(
    connection: IntegrationConnection,
    secretPayload: Record<string, unknown>
  ): Promise<IntegrationResource[]>;
  fetchEvents(
    connection: IntegrationConnection,
    secretPayload: Record<string, unknown>,
    sinceMs?: number
  ): Promise<IntegrationEventRecord[]>;
  fetchTelemetry(
    connection: IntegrationConnection,
    secretPayload: Record<string, unknown>
  ): Promise<IntegrationTelemetrySample[]>;
  sync(
    connection: IntegrationConnection,
    secretPayload: Record<string, unknown>,
    currentState?: IntegrationSyncState | null
  ): Promise<ConnectorSyncResult>;
  checkHealth(
    connection: IntegrationConnection,
    secretPayload: Record<string, unknown>
  ): Promise<ConnectorHealthCheckResult>;
  revokeCredentials(
    connection: IntegrationConnection,
    secretPayload: Record<string, unknown>
  ): Promise<void>;
}

export class ProviderNotImplementedError extends Error {
  public readonly statusCode = 501;
  public readonly code = 'PROVIDER_NOT_IMPLEMENTED';
  public readonly provider: IntegrationProviderId;

  constructor(provider: IntegrationProviderId, message?: string) {
    super(
      message ||
        `Live authentication for '${provider}' is not yet available. It is listed as a planned integration and will be enabled in an upcoming release.`
    );
    this.name = 'ProviderNotImplementedError';
    this.provider = provider;
    Object.setPrototypeOf(this, ProviderNotImplementedError.prototype);
  }
}

export class IntegrationValidationError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 400, code = 'INTEGRATION_VALIDATION_ERROR') {
    super(message);
    this.name = 'IntegrationValidationError';
    this.statusCode = statusCode;
    this.code = code;
    Object.setPrototypeOf(this, IntegrationValidationError.prototype);
  }
}
