import {
  IntegrationCategory,
  IntegrationProviderCatalogItem,
  IntegrationProviderId
} from '../../src/types/integrations';

export const INTEGRATION_CATEGORIES: Array<{
  id: IntegrationCategory;
  code: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  label: string;
  description: string;
}> = [
  {
    id: 'cloud_providers',
    code: 'A',
    label: 'Cloud Providers',
    description: 'Cloud infrastructure accounts, managed Kubernetes control planes, IAM & cloud cost signals.'
  },
  {
    id: 'scm',
    code: 'B',
    label: 'Source Code Management',
    description: 'Repositories, pull requests, commit history, and deployment change provenance.'
  },
  {
    id: 'cicd',
    code: 'C',
    label: 'CI/CD and Deployment',
    description: 'Build pipelines, GitOps sync states, release gates, and deployment rollouts.'
  },
  {
    id: 'containers_infra',
    code: 'D',
    label: 'Containers and Infrastructure',
    description: 'Container registries, IaC state graphs, and Helm release inventory.'
  },
  {
    id: 'monitoring_observability',
    code: 'E',
    label: 'Monitoring and Observability',
    description: 'External time-series metrics, alert rules, dashboards, and APM telemetry.'
  },
  {
    id: 'security_secrets',
    code: 'F',
    label: 'Security and Secrets',
    description: 'Secrets management, dynamic credentials, and cryptographic audit posture.'
  }
];

export const INTEGRATION_CATALOG: IntegrationProviderCatalogItem[] = [
  // A. CLOUD PROVIDERS
  {
    id: 'aws',
    name: 'Amazon Web Services (AWS)',
    shortName: 'AWS',
    category: 'cloud_providers',
    categoryLabel: 'Cloud Providers',
    description: 'Correlate EKS clusters, EC2/VPC topology, CloudWatch events, and AWS Billing with SkyOps incidents.',
    availability: 'PLANNED',
    availabilityMessage: 'AWS IAM Role / OIDC connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['IAM_ROLE', 'OIDC_FEDERATION'],
    recommendedScopes: ['eks:Describe*', 'ec2:Describe*', 'cloudwatch:GetMetricData', 'ce:GetCostAndUsage'],
    supportsPrivateCollector: true
  },
  {
    id: 'gcp',
    name: 'Google Cloud Platform (GCP)',
    shortName: 'GCP',
    category: 'cloud_providers',
    categoryLabel: 'Cloud Providers',
    description: 'Discover GKE clusters, Compute Engine nodes, Cloud Monitoring telemetry, and project IAM posture.',
    availability: 'PLANNED',
    availabilityMessage: 'GCP Workload Identity / Service Account connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['OIDC_FEDERATION', 'SERVICE_ACCOUNT'],
    recommendedScopes: ['container.clusters.get', 'compute.instances.list', 'monitoring.timeSeries.list'],
    supportsPrivateCollector: true
  },
  {
    id: 'azure',
    name: 'Microsoft Azure',
    shortName: 'Azure',
    category: 'cloud_providers',
    categoryLabel: 'Cloud Providers',
    description: 'Connect Azure subscriptions for AKS inventory, Virtual Machine insights, and Azure Monitor events.',
    availability: 'PLANNED',
    availabilityMessage: 'Azure Entra ID / Service Principal connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['OIDC_FEDERATION', 'OAUTH2'],
    recommendedScopes: ['Microsoft.ContainerService/managedClusters/read', 'Microsoft.Compute/virtualMachines/read'],
    supportsPrivateCollector: true
  },

  // B. SOURCE CODE MANAGEMENT
  {
    id: 'github',
    name: 'GitHub',
    shortName: 'GitHub',
    category: 'scm',
    categoryLabel: 'Source Code Management',
    description: 'Link commits, pull requests, and release tags directly to cluster rollouts and operational incidents.',
    availability: 'PLANNED',
    availabilityMessage: 'GitHub App / OAuth connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['GITHUB_APP', 'OAUTH2'],
    recommendedScopes: ['repo:read', 'metadata:read', 'pull_requests:read'],
    supportsPrivateCollector: true
  },
  {
    id: 'gitlab',
    name: 'GitLab',
    shortName: 'GitLab',
    category: 'scm',
    categoryLabel: 'Source Code Management',
    description: 'Ingest repository changes, merge requests, and tag history from GitLab.com or self-managed instances.',
    availability: 'PLANNED',
    availabilityMessage: 'GitLab OAuth2 / Group Token connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['OAUTH2', 'API_TOKEN'],
    recommendedScopes: ['read_api', 'read_repository'],
    supportsPrivateCollector: true
  },
  {
    id: 'bitbucket',
    name: 'Bitbucket',
    shortName: 'Bitbucket',
    category: 'scm',
    categoryLabel: 'Source Code Management',
    description: 'Track Bitbucket Cloud or Data Center repositories, pull requests, and branch deployments.',
    availability: 'PLANNED',
    availabilityMessage: 'Bitbucket OAuth2 connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['OAUTH2', 'API_TOKEN'],
    recommendedScopes: ['repository:read', 'pullrequest:read'],
    supportsPrivateCollector: true
  },

  // C. CI/CD AND DEPLOYMENT
  {
    id: 'jenkins',
    name: 'Jenkins',
    shortName: 'Jenkins',
    category: 'cicd',
    categoryLabel: 'CI/CD and Deployment',
    description: 'Surface Jenkins build outcomes, pipeline stage failures, and deployment triggers across clusters.',
    availability: 'PLANNED',
    availabilityMessage: 'Jenkins API / Outbound Collector connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['API_TOKEN', 'COLLECTOR_AGENT'],
    recommendedScopes: ['job:read', 'build:read'],
    supportsPrivateCollector: true
  },
  {
    id: 'github_actions',
    name: 'GitHub Actions',
    shortName: 'GitHub Actions',
    category: 'cicd',
    categoryLabel: 'CI/CD and Deployment',
    description: 'Monitor workflow runs, deployment job statuses, and artifact promotions linked to Kubernetes workloads.',
    availability: 'PLANNED',
    availabilityMessage: 'GitHub Actions workflow connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['GITHUB_APP', 'OAUTH2'],
    recommendedScopes: ['actions:read', 'deployments:read'],
    supportsPrivateCollector: false
  },
  {
    id: 'gitlab_cicd',
    name: 'GitLab CI/CD',
    shortName: 'GitLab CI/CD',
    category: 'cicd',
    categoryLabel: 'CI/CD and Deployment',
    description: 'Correlate GitLab Runner pipelines, environment deployments, and failed jobs with live cluster state.',
    availability: 'PLANNED',
    availabilityMessage: 'GitLab CI/CD pipeline connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['OAUTH2', 'API_TOKEN'],
    recommendedScopes: ['read_api'],
    supportsPrivateCollector: true
  },
  {
    id: 'argocd',
    name: 'Argo CD',
    shortName: 'Argo CD',
    category: 'cicd',
    categoryLabel: 'CI/CD and Deployment',
    description: 'Track GitOps Application sync state, drift detection, and revision rollbacks across Kubernetes environments.',
    availability: 'PLANNED',
    availabilityMessage: 'Argo CD connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['API_TOKEN', 'COLLECTOR_AGENT'],
    recommendedScopes: ['applications:get', 'logs:get'],
    supportsPrivateCollector: true
  },
  {
    id: 'azure_devops',
    name: 'Azure DevOps',
    shortName: 'Azure DevOps',
    category: 'cicd',
    categoryLabel: 'CI/CD and Deployment',
    description: 'Ingest Azure Pipelines build releases, deployment approvals, and repository commits.',
    availability: 'PLANNED',
    availabilityMessage: 'Azure DevOps OAuth2 / PAT connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['OAUTH2', 'API_TOKEN'],
    recommendedScopes: ['vso.build', 'vso.release'],
    supportsPrivateCollector: true
  },

  // D. CONTAINERS AND INFRASTRUCTURE
  {
    id: 'docker',
    name: 'Docker',
    shortName: 'Docker',
    category: 'containers_infra',
    categoryLabel: 'Containers and Infrastructure',
    description: 'Inspect container image digests, registry tags, and vulnerability provenance for running pods.',
    availability: 'PLANNED',
    availabilityMessage: 'Docker Hub / Registry connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['API_TOKEN', 'COLLECTOR_AGENT'],
    recommendedScopes: ['registry:read'],
    supportsPrivateCollector: true
  },
  {
    id: 'terraform',
    name: 'Terraform',
    shortName: 'Terraform',
    category: 'containers_infra',
    categoryLabel: 'Containers and Infrastructure',
    description: 'Connect Terraform Cloud/Enterprise workspaces to correlate plan/apply runs and IaC drift.',
    availability: 'PLANNED',
    availabilityMessage: 'Terraform workspace connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['API_TOKEN', 'OIDC_FEDERATION'],
    recommendedScopes: ['workspaces:read', 'runs:read', 'state:read'],
    supportsPrivateCollector: true
  },
  {
    id: 'helm',
    name: 'Helm',
    shortName: 'Helm',
    category: 'containers_infra',
    categoryLabel: 'Containers and Infrastructure',
    description: 'Index Helm chart repositories, release revisions, and values diffs for cluster workloads.',
    availability: 'PLANNED',
    availabilityMessage: 'Helm registry connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['API_TOKEN', 'COLLECTOR_AGENT'],
    recommendedScopes: ['charts:read', 'releases:read'],
    supportsPrivateCollector: true
  },

  // E. MONITORING AND OBSERVABILITY
  {
    id: 'prometheus',
    name: 'Prometheus',
    shortName: 'Prometheus',
    category: 'monitoring_observability',
    categoryLabel: 'Monitoring and Observability',
    description: 'Query external Prometheus / Thanos endpoints and correlate Alertmanager alerts with SkyOps.',
    availability: 'PLANNED',
    availabilityMessage: 'Prometheus query/Alertmanager connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['MUTUAL_TLS', 'API_TOKEN', 'COLLECTOR_AGENT'],
    recommendedScopes: ['metrics:read', 'alerts:read'],
    supportsPrivateCollector: true
  },
  {
    id: 'grafana',
    name: 'Grafana',
    shortName: 'Grafana',
    category: 'monitoring_observability',
    categoryLabel: 'Monitoring and Observability',
    description: 'Sync Grafana alert rules, annotations, and dashboard links into SkyOps incident timelines.',
    availability: 'PLANNED',
    availabilityMessage: 'Grafana Service Account connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['API_TOKEN', 'COLLECTOR_AGENT'],
    recommendedScopes: ['alerts:read', 'annotations:read', 'dashboards:read'],
    supportsPrivateCollector: true
  },
  {
    id: 'datadog',
    name: 'Datadog',
    shortName: 'Datadog',
    category: 'monitoring_observability',
    categoryLabel: 'Monitoring and Observability',
    description: 'Ingest Datadog monitors, APM traces, and host alerts alongside Kubernetes telemetry.',
    availability: 'PLANNED',
    availabilityMessage: 'Datadog API/App Key connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['API_TOKEN'],
    recommendedScopes: ['monitors_read', 'events_read', 'timeseries_query'],
    supportsPrivateCollector: false
  },
  {
    id: 'new_relic',
    name: 'New Relic',
    shortName: 'New Relic',
    category: 'monitoring_observability',
    categoryLabel: 'Monitoring and Observability',
    description: 'Correlate New Relic APM entities, NRQL alert conditions, and incident violations.',
    availability: 'PLANNED',
    availabilityMessage: 'New Relic User API Key connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['API_TOKEN'],
    recommendedScopes: ['nerdgraph:read', 'alerts:read'],
    supportsPrivateCollector: false
  },

  // F. SECURITY AND SECRETS
  {
    id: 'hashicorp_vault',
    name: 'HashiCorp Vault',
    shortName: 'Vault',
    category: 'security_secrets',
    categoryLabel: 'Security and Secrets',
    description: 'Monitor Vault lease health, dynamic secret expiration, and PKI certificate rotations.',
    availability: 'PLANNED',
    availabilityMessage: 'HashiCorp Vault AppRole / OIDC connector authentication is not yet available in this release.',
    plannedPhase: 'Prompt 2',
    supportsMultipleInstances: true,
    supportedAuthMethods: ['APP_ROLE', 'OIDC_FEDERATION', 'COLLECTOR_AGENT'],
    recommendedScopes: ['sys/health:read', 'sys/leases:read'],
    supportsPrivateCollector: true
  }
];

export function getCatalogItem(provider: IntegrationProviderId): IntegrationProviderCatalogItem | undefined {
  return INTEGRATION_CATALOG.find((item) => item.id === provider);
}
