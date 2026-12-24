export type IntegrationCategory =
  | 'cloud_providers'
  | 'scm'
  | 'cicd'
  | 'containers_infra'
  | 'monitoring_observability'
  | 'security_secrets';

export type IntegrationProviderId =
  | 'aws'
  | 'gcp'
  | 'azure'
  | 'github'
  | 'gitlab'
  | 'bitbucket'
  | 'jenkins'
  | 'github_actions'
  | 'gitlab_cicd'
  | 'argocd'
  | 'azure_devops'
  | 'docker'
  | 'terraform'
  | 'helm'
  | 'prometheus'
  | 'grafana'
  | 'datadog'
  | 'new_relic'
  | 'hashicorp_vault';

export type IntegrationLifecycleStatus =
  | 'NOT_CONNECTED'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'CONNECTION_ERROR'
  | 'DISCONNECTED'
  | 'SYNCING';

export type IntegrationHealthStatus =
  | 'HEALTHY'
  | 'DEGRADED'
  | 'UNHEALTHY'
  | 'UNKNOWN';

export type IntegrationAuthMethod =
  | 'IAM_ROLE'
  | 'OIDC_FEDERATION'
  | 'SERVICE_ACCOUNT'
  | 'OAUTH2'
  | 'GITHUB_APP'
  | 'API_TOKEN'
  | 'MUTUAL_TLS'
  | 'COLLECTOR_AGENT'
  | 'APP_ROLE';

export type IntegrationAvailability = 'AVAILABLE' | 'PLANNED';

export type IntegrationCollectorMode = 'CLOUD_API' | 'CUSTOMER_HOSTED_COLLECTOR';

export interface IntegrationProviderCatalogItem {
  id: IntegrationProviderId;
  name: string;
  shortName: string;
  category: IntegrationCategory;
  categoryLabel: string;
  description: string;
  availability: IntegrationAvailability;
  availabilityMessage: string;
  plannedPhase?: string;
  supportsMultipleInstances: boolean;
  supportedAuthMethods: IntegrationAuthMethod[];
  recommendedScopes: string[];
  supportsPrivateCollector: boolean;
}

/**
 * Organization-scoped external tool integration connection.
 * Never holds plaintext tokens, passwords, private keys, or ciphertext.
 */
export interface IntegrationConnection {
  id: string;
  orgId: string;
  provider: IntegrationProviderId;
  category: IntegrationCategory;
  displayName: string;
  status: IntegrationLifecycleStatus;
  authMethod: IntegrationAuthMethod;
  scopes: string[];
  accountId: string;
  accountName: string;
  connectedOrganization?: string;
  credentialRefId?: string;
  collectorMode: IntegrationCollectorMode;
  collectorEndpoint?: string;
  linkedClusterId?: string;
  environment?: 'production' | 'staging' | 'development';
  healthStatus: IntegrationHealthStatus;
  lastSuccessfulSyncAt?: number;
  lastError?: string;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

/**
 * Server-side encrypted credential reference record.
 * Stored isolated from IntegrationConnection and strictly never exposed to browser code.
 */
export interface IntegrationCredentialReference {
  id: string;
  orgId: string;
  connectionId: string;
  provider: IntegrationProviderId;
  authMethod: IntegrationAuthMethod;
  secretBackend: 'AES256_GCM_ENVELOPE' | 'GCP_SECRET_MANAGER';
  keyVersion: number;
  ciphertext: string;
  secretFingerprint: string;
  externalSecretResource?: string;
  scopes: string[];
  status: 'ACTIVE' | 'ROTATED' | 'REVOKED';
  createdAt: number;
  rotatedAt?: number;
  revokedAt?: number;
}

export interface IntegrationSyncState {
  connectionId: string;
  orgId: string;
  provider: IntegrationProviderId;
  status: 'IDLE' | 'SYNCING' | 'SUCCEEDED' | 'FAILED';
  lastSyncStartedAt?: number;
  lastSuccessfulSyncAt?: number;
  lastError?: string;
  cursor?: string;
  discoveredResourceCount: number;
  updatedAt: number;
}

export interface IntegrationResource {
  id: string;
  orgId: string;
  connectionId: string;
  provider: IntegrationProviderId | 'kubernetes';
  resourceType: string;
  externalId: string;
  name: string;
  environmentId?: string;
  serviceId?: string;
  region?: string;
  status: string;
  metadata?: Record<string, unknown>;
  discoveredAt: number;
  updatedAt: number;
}

export interface IntegrationEnvironment {
  id: string;
  orgId: string;
  name: string;
  type: 'production' | 'staging' | 'development';
  clusterIds: string[];
  integrationConnectionIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface IntegrationService {
  id: string;
  orgId: string;
  name: string;
  environmentId?: string;
  clusterIds: string[];
  resourceIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface IntegrationResourceRelationship {
  id: string;
  orgId: string;
  sourceResourceId: string;
  targetResourceId: string;
  relationshipType: 'DEPLOYS_TO' | 'RUNS_ON' | 'MONITORS' | 'OWNS' | 'DEPENDS_ON' | 'BUILT_FROM';
  metadata?: Record<string, unknown>;
  createdAt: number;
}

export interface IntegrationOnboardingContext {
  clusterId: string;
  clusterName: string;
  environment?: string;
  orgId?: string;
}
