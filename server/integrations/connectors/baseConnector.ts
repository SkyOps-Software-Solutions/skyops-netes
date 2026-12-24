import {
  IntegrationCategory,
  IntegrationConnection,
  IntegrationProviderId,
  IntegrationResource,
  IntegrationSyncState
} from '../../../src/types/integrations';
import {
  ConnectorAuthInput,
  ConnectorAuthResult,
  ConnectorHealthCheckResult,
  ConnectorSyncResult,
  ConnectorValidationResult,
  IIntegrationConnector,
  IntegrationEventRecord,
  IntegrationTelemetrySample,
  ProviderNotImplementedError
} from '../types';

/**
 * Base class for planned external provider connectors.
 * Guarantees fail-closed honesty: unimplemented providers never fabricate
 * authentication success, resources, events, or health signals.
 */
export class BasePlannedConnector implements IIntegrationConnector {
  public readonly isImplemented = false;

  constructor(
    public readonly provider: IntegrationProviderId,
    public readonly category: IntegrationCategory,
    protected readonly displayName: string
  ) {}

  public async authenticate(_input: ConnectorAuthInput): Promise<ConnectorAuthResult> {
    throw new ProviderNotImplementedError(
      this.provider,
      `${this.displayName} connector authentication is not yet implemented in this release.`
    );
  }

  public async validateConnection(
    _connection: IntegrationConnection,
    _secretPayload: Record<string, unknown>
  ): Promise<ConnectorValidationResult> {
    throw new ProviderNotImplementedError(this.provider);
  }

  public async discoverResources(
    _connection: IntegrationConnection,
    _secretPayload: Record<string, unknown>
  ): Promise<IntegrationResource[]> {
    throw new ProviderNotImplementedError(this.provider);
  }

  public async fetchEvents(
    _connection: IntegrationConnection,
    _secretPayload: Record<string, unknown>,
    _sinceMs?: number
  ): Promise<IntegrationEventRecord[]> {
    throw new ProviderNotImplementedError(this.provider);
  }

  public async fetchTelemetry(
    _connection: IntegrationConnection,
    _secretPayload: Record<string, unknown>
  ): Promise<IntegrationTelemetrySample[]> {
    throw new ProviderNotImplementedError(this.provider);
  }

  public async sync(
    _connection: IntegrationConnection,
    _secretPayload: Record<string, unknown>,
    _currentState?: IntegrationSyncState | null
  ): Promise<ConnectorSyncResult> {
    throw new ProviderNotImplementedError(this.provider);
  }

  public async checkHealth(
    _connection: IntegrationConnection,
    _secretPayload: Record<string, unknown>
  ): Promise<ConnectorHealthCheckResult> {
    throw new ProviderNotImplementedError(this.provider);
  }

  public async revokeCredentials(
    _connection: IntegrationConnection,
    _secretPayload: Record<string, unknown>
  ): Promise<void> {
    // No external state to revoke when planned connector is unimplemented
  }
}

export class AwsConnector extends BasePlannedConnector {
  constructor() { super('aws', 'cloud_providers', 'Amazon Web Services (AWS)'); }
}
export class GcpConnector extends BasePlannedConnector {
  constructor() { super('gcp', 'cloud_providers', 'Google Cloud Platform (GCP)'); }
}
export class AzureConnector extends BasePlannedConnector {
  constructor() { super('azure', 'cloud_providers', 'Microsoft Azure'); }
}
export class GitHubConnector extends BasePlannedConnector {
  constructor() { super('github', 'scm', 'GitHub'); }
}
export class GitLabConnector extends BasePlannedConnector {
  constructor() { super('gitlab', 'scm', 'GitLab'); }
}
export class BitbucketConnector extends BasePlannedConnector {
  constructor() { super('bitbucket', 'scm', 'Bitbucket'); }
}
export class JenkinsConnector extends BasePlannedConnector {
  constructor() { super('jenkins', 'cicd', 'Jenkins'); }
}
export class GitHubActionsConnector extends BasePlannedConnector {
  constructor() { super('github_actions', 'cicd', 'GitHub Actions'); }
}
export class GitLabCicdConnector extends BasePlannedConnector {
  constructor() { super('gitlab_cicd', 'cicd', 'GitLab CI/CD'); }
}
export class ArgoCdConnector extends BasePlannedConnector {
  constructor() { super('argocd', 'cicd', 'Argo CD'); }
}
export class AzureDevOpsConnector extends BasePlannedConnector {
  constructor() { super('azure_devops', 'cicd', 'Azure DevOps'); }
}
export class DockerConnector extends BasePlannedConnector {
  constructor() { super('docker', 'containers_infra', 'Docker'); }
}
export class TerraformConnector extends BasePlannedConnector {
  constructor() { super('terraform', 'containers_infra', 'Terraform'); }
}
export class HelmConnector extends BasePlannedConnector {
  constructor() { super('helm', 'containers_infra', 'Helm'); }
}
export class PrometheusConnector extends BasePlannedConnector {
  constructor() { super('prometheus', 'monitoring_observability', 'Prometheus'); }
}
export class GrafanaConnector extends BasePlannedConnector {
  constructor() { super('grafana', 'monitoring_observability', 'Grafana'); }
}
export class DatadogConnector extends BasePlannedConnector {
  constructor() { super('datadog', 'monitoring_observability', 'Datadog'); }
}
export class NewRelicConnector extends BasePlannedConnector {
  constructor() { super('new_relic', 'monitoring_observability', 'New Relic'); }
}
export class HashiCorpVaultConnector extends BasePlannedConnector {
  constructor() { super('hashicorp_vault', 'security_secrets', 'HashiCorp Vault'); }
}

export function createDefaultConnectorRegistry(): Map<IntegrationProviderId, IIntegrationConnector> {
  const connectors: IIntegrationConnector[] = [
    new AwsConnector(),
    new GcpConnector(),
    new AzureConnector(),
    new GitHubConnector(),
    new GitLabConnector(),
    new BitbucketConnector(),
    new JenkinsConnector(),
    new GitHubActionsConnector(),
    new GitLabCicdConnector(),
    new ArgoCdConnector(),
    new AzureDevOpsConnector(),
    new DockerConnector(),
    new TerraformConnector(),
    new HelmConnector(),
    new PrometheusConnector(),
    new GrafanaConnector(),
    new DatadogConnector(),
    new NewRelicConnector(),
    new HashiCorpVaultConnector()
  ];

  const registry = new Map<IntegrationProviderId, IIntegrationConnector>();
  for (const connector of connectors) {
    registry.set(connector.provider, connector);
  }
  return registry;
}
