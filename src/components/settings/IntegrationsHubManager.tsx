import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unplug,
  Webhook,
  X
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import {
  Cluster,
  IntegrationAuthMethod,
  IntegrationCategory,
  IntegrationCollectorMode,
  IntegrationConnection,
  IntegrationHealthStatus,
  IntegrationLifecycleStatus,
  IntegrationOnboardingContext,
  IntegrationProviderCatalogItem,
  IntegrationProviderId
} from '../../types/index';
import { Button, Modal } from '../common/UI';
import { IntegrationIcon } from './IntegrationIcons';

interface CategoryMeta {
  id: IntegrationCategory;
  code: string;
  label: string;
  description: string;
}

interface IntegrationsHubManagerProps {
  clusters?: Cluster[];
  onboardingContext?: IntegrationOnboardingContext | null;
  onClearOnboardingContext?: () => void;
  onNavigateToAlerts?: () => void;
  onNavigateToWebhooks?: () => void;
}

const LIFECYCLE_LABELS: Record<IntegrationLifecycleStatus, { label: string; className: string }> = {
  NOT_CONNECTED: {
    label: 'Not Connected',
    className: 'bg-zinc-900 text-zinc-400 border-zinc-700/80'
  },
  CONNECTING: {
    label: 'Connecting',
    className: 'bg-sky-950/60 text-sky-300 border-sky-700/60'
  },
  CONNECTED: {
    label: 'Connected',
    className: 'bg-emerald-950/70 text-emerald-300 border-emerald-700/70'
  },
  CONNECTION_ERROR: {
    label: 'Connection Error',
    className: 'bg-rose-950/70 text-rose-300 border-rose-700/70'
  },
  DISCONNECTED: {
    label: 'Disconnected',
    className: 'bg-amber-950/60 text-amber-300 border-amber-700/60'
  },
  SYNCING: {
    label: 'Syncing',
    className: 'bg-sky-950/70 text-sky-300 border-sky-700/70'
  }
};

const HEALTH_BADGES: Record<IntegrationHealthStatus, { label: string; className: string }> = {
  HEALTHY: {
    label: 'Healthy',
    className: 'bg-emerald-950/60 text-emerald-300 border-emerald-800/70'
  },
  DEGRADED: {
    label: 'Degraded',
    className: 'bg-amber-950/60 text-amber-300 border-amber-800/70'
  },
  UNHEALTHY: {
    label: 'Unhealthy',
    className: 'bg-rose-950/60 text-rose-300 border-rose-800/70'
  },
  UNKNOWN: {
    label: 'Unknown',
    className: 'bg-zinc-900 text-zinc-400 border-zinc-700/80'
  }
};

const AUTH_METHOD_LABELS: Record<IntegrationAuthMethod, string> = {
  IAM_ROLE: 'AWS IAM Role (AssumeRole / ExternalId)',
  OIDC_FEDERATION: 'Workload Identity / OIDC Federation',
  SERVICE_ACCOUNT: 'Cloud Service Account Credential',
  OAUTH2: 'OAuth 2.0 Workspace App',
  GITHUB_APP: 'GitHub App Installation',
  API_TOKEN: 'Scoped Read-Only API Token',
  MUTUAL_TLS: 'Mutual TLS Client Certificate',
  COLLECTOR_AGENT: 'Customer-Hosted Outbound Collector',
  APP_ROLE: 'Vault AppRole / Workload Identity'
};

function formatTimestamp(ts?: number): string {
  if (!ts) return 'Never synced';
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return 'Unknown';
  }
}

export const IntegrationsHubManager: React.FC<IntegrationsHubManagerProps> = ({
  clusters = [],
  onboardingContext,
  onClearOnboardingContext,
  onNavigateToAlerts,
  onNavigateToWebhooks
}) => {
  const { currentOrg, canManageOrgSettings } = useAuth();
  const [categories, setCategories] = useState<CategoryMeta[]>([]);
  const [providers, setProviders] = useState<IntegrationProviderCatalogItem[]>([]);
  const [connections, setConnections] = useState<IntegrationConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | IntegrationCategory>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CONNECTED' | 'PLANNED' | 'ATTENTION'>('ALL');

  // Provider Connect / Details modal state
  const [activeProvider, setActiveProvider] = useState<IntegrationProviderCatalogItem | null>(null);
  const [connectDisplayName, setConnectDisplayName] = useState('');
  const [connectAccountId, setConnectAccountId] = useState('');
  const [connectAccountName, setConnectAccountName] = useState('');
  const [connectOrgName, setConnectOrgName] = useState('');
  const [connectAuthMethod, setConnectAuthMethod] = useState<IntegrationAuthMethod>('API_TOKEN');
  const [connectCollectorMode, setConnectCollectorMode] = useState<IntegrationCollectorMode>('CLOUD_API');
  const [connectCollectorEndpoint, setConnectCollectorEndpoint] = useState('');
  const [connectClusterId, setConnectClusterId] = useState('');
  const [connectEnvironment, setConnectEnvironment] = useState<'production' | 'staging' | 'development'>('production');
  const [connectSecretToken, setConnectSecretToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Rotate / Reconnect modal state
  const [rotateTarget, setRotateTarget] = useState<IntegrationConnection | null>(null);
  const [rotateSecretValue, setRotateSecretValue] = useState('');
  const [rotating, setRotating] = useState(false);
  const [rotateError, setRotateError] = useState<string | null>(null);
  const [busyConnectionId, setBusyConnectionId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!currentOrg?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const [catalogRes, connectionsRes] = await Promise.all([
        api.getIntegrationCatalog(),
        api.getIntegrationConnections()
      ]);
      setCategories(Array.isArray(catalogRes.categories) ? catalogRes.categories : []);
      setProviders(Array.isArray(catalogRes.providers) ? catalogRes.providers : []);
      setConnections(Array.isArray(connectionsRes.connections) ? connectionsRes.connections : []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load organization integrations catalog.');
    } finally {
      setLoading(false);
    }
  }, [currentOrg?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Pre-fill cluster/environment context if arrived from post-handshake smart onboarding
  useEffect(() => {
    if (onboardingContext?.clusterId) {
      setConnectClusterId(onboardingContext.clusterId);
      const env = onboardingContext.environment?.toLowerCase();
      if (env === 'production' || env === 'staging' || env === 'development') {
        setConnectEnvironment(env);
      }
    }
  }, [onboardingContext]);

  const connectionsByProvider = useMemo(() => {
    const map = new Map<IntegrationProviderId, IntegrationConnection[]>();
    for (const conn of connections) {
      const list = map.get(conn.provider) || [];
      list.push(conn);
      map.set(conn.provider, list);
    }
    return map;
  }, [connections]);

  const connectedCount = useMemo(
    () => connections.filter((c) => c.status === 'CONNECTED' || c.status === 'SYNCING').length,
    [connections]
  );

  const availableCount = useMemo(
    () => providers.filter((p) => p.availability === 'AVAILABLE').length,
    [providers]
  );

  const plannedCount = useMemo(
    () => providers.filter((p) => p.availability === 'PLANNED').length,
    [providers]
  );

  const getEffectiveProviderStatus = (provider: IntegrationProviderCatalogItem): IntegrationLifecycleStatus => {
    const list = connectionsByProvider.get(provider.id) || [];
    if (list.length === 0) return 'NOT_CONNECTED';
    if (list.some((c) => c.status === 'SYNCING')) return 'SYNCING';
    if (list.some((c) => c.status === 'CONNECTED')) return 'CONNECTED';
    if (list.some((c) => c.status === 'CONNECTION_ERROR')) return 'CONNECTION_ERROR';
    if (list.some((c) => c.status === 'CONNECTING')) return 'CONNECTING';
    return 'DISCONNECTED';
  };

  const filteredProviders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return providers.filter((p) => {
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) return false;
      const effectiveStatus = getEffectiveProviderStatus(p);
      if (statusFilter === 'CONNECTED' && effectiveStatus !== 'CONNECTED' && effectiveStatus !== 'SYNCING') {
        return false;
      }
      if (statusFilter === 'PLANNED' && p.availability !== 'PLANNED') {
        return false;
      }
      if (
        statusFilter === 'ATTENTION' &&
        effectiveStatus !== 'CONNECTION_ERROR' &&
        effectiveStatus !== 'DISCONNECTED'
      ) {
        return false;
      }
      if (q) {
        const haystack = `${p.name} ${p.shortName} ${p.categoryLabel} ${p.description}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [providers, searchQuery, selectedCategory, statusFilter, connectionsByProvider]);

  const groupedCategories = useMemo(() => {
    return categories
      .map((cat) => ({
        category: cat,
        items: filteredProviders.filter((p) => p.category === cat.id)
      }))
      .filter((group) => group.items.length > 0);
  }, [categories, filteredProviders]);

  const openProviderModal = (provider: IntegrationProviderCatalogItem) => {
    setActiveProvider(provider);
    setModalError(null);
    setConnectDisplayName(`${provider.shortName} — ${currentOrg?.name || 'Workspace'}`);
    setConnectAccountId('');
    setConnectAccountName('');
    setConnectOrgName(currentOrg?.name || '');
    setConnectAuthMethod(provider.supportedAuthMethods[0] || 'API_TOKEN');
    setConnectCollectorMode('CLOUD_API');
    setConnectCollectorEndpoint('');
    setConnectSecretToken('');
    if (onboardingContext?.clusterId) {
      setConnectClusterId(onboardingContext.clusterId);
    } else if (!connectClusterId && clusters[0]?.id) {
      setConnectClusterId(clusters[0].id);
    }
  };

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProvider) return;
    if (activeProvider.availability !== 'AVAILABLE') {
      setModalError(activeProvider.availabilityMessage);
      return;
    }

    try {
      setSubmitting(true);
      setModalError(null);
      await api.connectIntegration({
        provider: activeProvider.id,
        displayName: connectDisplayName.trim(),
        authMethod: connectAuthMethod,
        accountId: connectAccountId.trim(),
        accountName: connectAccountName.trim(),
        connectedOrganization: connectOrgName.trim() || undefined,
        scopes: activeProvider.recommendedScopes,
        credentials: {
          token: connectSecretToken
        },
        collectorMode: connectCollectorMode,
        collectorEndpoint:
          connectCollectorMode === 'CUSTOMER_HOSTED_COLLECTOR' && connectCollectorEndpoint.trim()
            ? connectCollectorEndpoint.trim()
            : undefined,
        linkedClusterId: connectClusterId || undefined,
        environment: connectEnvironment
      });
      setActionBanner({
        type: 'success',
        message: `Connected ${activeProvider.name} (${connectAccountName.trim()}) to ${currentOrg?.name || 'organization'}.`
      });
      setActiveProvider(null);
      await loadData();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to establish integration connection.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDisconnect = async (conn: IntegrationConnection) => {
    try {
      setBusyConnectionId(conn.id);
      setActionBanner(null);
      await api.disconnectIntegration(conn.id);
      setActionBanner({
        type: 'success',
        message: `Disconnected "${conn.displayName}" and revoked its active credential reference.`
      });
      await loadData();
    } catch (err: any) {
      setActionBanner({
        type: 'error',
        message: err?.message || 'Failed to disconnect integration.'
      });
    } finally {
      setBusyConnectionId(null);
    }
  };

  const handleReconnect = async (conn: IntegrationConnection) => {
    try {
      setBusyConnectionId(conn.id);
      setActionBanner(null);
      await api.reconnectIntegration(conn.id);
      setActionBanner({
        type: 'success',
        message: `Reconnected "${conn.displayName}".`
      });
      await loadData();
    } catch (err: any) {
      // If reconnect requires fresh credentials (because disconnect revoked old key), prompt credential modal
      if (
        err?.code === 'CREDENTIALS_REVOKED' ||
        err?.code === 'CREDENTIAL_ROTATION_REQUIRED' ||
        /revoked/i.test(err?.message || '')
      ) {
        setRotateTarget(conn);
        setRotateSecretValue('');
        setRotateError('Previous credential was revoked on disconnect. Enter a new credential to reconnect securely.');
      } else {
        setActionBanner({
          type: 'error',
          message: err?.message || 'Failed to reconnect integration.'
        });
      }
    } finally {
      setBusyConnectionId(null);
    }
  };

  const handleRotateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rotateTarget || !rotateSecretValue.trim()) return;
    try {
      setRotating(true);
      setRotateError(null);
      if (rotateTarget.status === 'DISCONNECTED') {
        await api.reconnectIntegration(rotateTarget.id, { token: rotateSecretValue.trim() });
        setActionBanner({
          type: 'success',
          message: `Rotated credential and reconnected "${rotateTarget.displayName}".`
        });
      } else {
        const res = await api.rotateIntegrationCredentials(rotateTarget.id, {
          token: rotateSecretValue.trim()
        });
        setActionBanner({
          type: 'success',
          message: `Rotated encrypted credentials for "${rotateTarget.displayName}" (key v${res.keyVersion}).`
        });
      }
      setRotateTarget(null);
      setRotateSecretValue('');
      await loadData();
    } catch (err: any) {
      setRotateError(err?.message || 'Failed to rotate credentials.');
    } finally {
      setRotating(false);
    }
  };

  const handleDeleteConnection = async (conn: IntegrationConnection) => {
    try {
      setBusyConnectionId(conn.id);
      setActionBanner(null);
      await api.deleteIntegrationConnection(conn.id);
      setActionBanner({
        type: 'success',
        message: `Removed integration "${conn.displayName}" and purged encrypted credentials.`
      });
      await loadData();
    } catch (err: any) {
      setActionBanner({
        type: 'error',
        message: err?.message || 'Failed to remove integration.'
      });
    } finally {
      setBusyConnectionId(null);
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setStatusFilter('ALL');
  };

  const outboundTarget = onNavigateToAlerts || onNavigateToWebhooks;

  return (
    <div className="space-y-6 font-sans text-zinc-100">
      {/* Smart Cluster Onboarding Banner */}
      {onboardingContext && (
        <div className="p-4 rounded-xl bg-sky-950/35 border border-sky-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-950/80 border border-emerald-700/60 flex items-center justify-center text-emerald-400 shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-white">
                  Cluster context preserved: {onboardingContext.clusterName}
                </span>
                {onboardingContext.environment && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-sky-900/50 text-sky-300 border border-sky-700/60">
                    {onboardingContext.environment}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">
                Your Kubernetes cluster is actively streaming telemetry. Review planned cloud, SCM, CI/CD, observability, and secret-management connectors below or configure outbound alert webhooks now.
              </p>
            </div>
          </div>
          {onClearOnboardingContext && (
            <button
              type="button"
              onClick={onClearOnboardingContext}
              className="self-start sm:self-center p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800/80 transition-colors cursor-pointer"
              title="Dismiss onboarding context banner"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Header & Summary Strip */}
      <div className="p-5 sm:p-6 rounded-2xl bg-zinc-900/40 border border-zinc-800/80 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sky-400 font-mono font-semibold uppercase tracking-wider text-[11px]">
              <Layers className="w-4 h-4" /> Unified Integration Foundation
            </div>
            <h3 className="text-base font-bold text-white">
              DevOps Tools, Cloud Providers & Telemetry Connectors
            </h3>
            <p className="text-xs text-zinc-400 max-w-3xl leading-relaxed">
              Connect {currentOrg?.name || 'your organization'}'s external platforms into SkyOps. Integrations support multi-account isolation, encrypted server-side credentials, least-privilege scopes, and future customer-hosted collectors for private networks.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <div className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800/90 text-xs">
              <span className="text-zinc-500 block text-[10px] font-mono uppercase">Connected</span>
              <span className="font-mono font-bold text-emerald-400">{connectedCount}</span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800/90 text-xs">
              <span className="text-zinc-500 block text-[10px] font-mono uppercase">Catalog Tools</span>
              <span className="font-mono font-bold text-zinc-100">{providers.length || 19}</span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800/90 text-xs">
              <span className="text-zinc-500 block text-[10px] font-mono uppercase">Connector Status</span>
              <span className="font-mono font-semibold text-amber-300">
                {availableCount > 0 ? `${availableCount} Live · ${plannedCount} Planned` : `${plannedCount || 19} Planned`}
              </span>
            </div>
          </div>
        </div>

        {/* Security & Multi-Tenancy Note */}
        <div className="pt-3 border-t border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] text-zinc-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Scoped to <strong className="text-zinc-200">{currentOrg?.name || 'Active Organization'}</strong>. Plaintext tokens are never stored in Firestore or exposed to browser code; all mutations require <code className="text-zinc-300">OWNER</code> or <code className="text-zinc-300">ADMIN</code> permissions and are recorded in the Activity Log.
            </span>
          </div>
          {outboundTarget && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={outboundTarget}
              icon={<Webhook className="w-3.5 h-3.5 text-sky-400" />}
              className="shrink-0 text-xs"
            >
              Outbound Alert Webhooks
            </Button>
          )}
        </div>
      </div>

      {/* Action / Error Banner */}
      {actionBanner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            actionBanner.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-800/80 text-emerald-300'
              : 'bg-rose-950/40 border-rose-800/80 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{actionBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            className="text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {!canManageOrgSettings && (
        <div className="p-3.5 rounded-xl bg-amber-950/25 border border-amber-800/50 text-xs text-amber-200 flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Read-only integration view: Only workspace <strong>OWNER</strong> or <strong>ADMIN</strong> members can connect, disconnect, rotate credentials, or remove integrations.
          </span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/80 text-rose-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={loadData} icon={<RefreshCw className="w-3.5 h-3.5" />}>
            Retry
          </Button>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="p-4 rounded-xl bg-zinc-900/35 border border-zinc-800/80 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tools (e.g., AWS, GitHub, Jenkins, Prometheus, Vault)..."
              className="w-full pl-9 pr-8 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-sky-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono text-zinc-500">Status:</span>
            {(
              [
                { id: 'ALL', label: 'All' },
                { id: 'CONNECTED', label: 'Connected' },
                { id: 'PLANNED', label: 'Planned' },
                { id: 'ATTENTION', label: 'Disconnected / Error' }
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  statusFilter === opt.id
                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                    : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-zinc-800/70">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-sky-500/15 text-sky-300 border-sky-500/40 font-semibold'
                : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-white'
            }`}
          >
            All Categories ({providers.length || 19})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-sky-500/15 text-sky-300 border-sky-500/40 font-semibold'
                  : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-white'
              }`}
            >
              {cat.code}. {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Organization Configured / Connected Instances Section */}
      {connections.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold font-mono uppercase tracking-wider text-zinc-200 flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              Organization Connections ({connections.length})
            </h4>
            <span className="text-[11px] text-zinc-500">
              Supports multiple accounts, projects, and instances per organization
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {connections.map((conn) => {
              const statusMeta = LIFECYCLE_LABELS[conn.status] || LIFECYCLE_LABELS.NOT_CONNECTED;
              const healthMeta = HEALTH_BADGES[conn.healthStatus] || HEALTH_BADGES.UNKNOWN;
              const catalogItem = providers.find((p) => p.id === conn.provider);
              const isBusy = busyConnectionId === conn.id;

              return (
                <div
                  key={conn.id}
                  className="p-4 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0">
                          <IntegrationIcon provider={conn.provider} className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">{conn.displayName}</div>
                          <div className="text-[11px] text-zinc-400 font-mono truncate">
                            {catalogItem?.name || conn.provider} · Account: {conn.accountName} ({conn.accountId})
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${statusMeta.className}`}>
                          {statusMeta.label}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${healthMeta.className}`}>
                          Health: {healthMeta.label}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] bg-zinc-900/50 border border-zinc-800/70 rounded-lg p-3 font-mono">
                      <div>
                        <span className="text-zinc-500 block">Connected Organization</span>
                        <span className="text-zinc-200">{conn.connectedOrganization || currentOrg?.name}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block">Last Successful Sync</span>
                        <span className="text-zinc-200">{formatTimestamp(conn.lastSuccessfulSyncAt)}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block">Auth Method</span>
                        <span className="text-zinc-300">{conn.authMethod}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block">Collector Transport</span>
                        <span className="text-zinc-300">
                          {conn.collectorMode === 'CUSTOMER_HOSTED_COLLECTOR' ? 'Private Collector' : 'Cloud API'}
                        </span>
                      </div>
                    </div>

                    {conn.scopes && conn.scopes.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-mono uppercase text-zinc-500">Granted Scopes:</span>
                        {conn.scopes.map((scope) => (
                          <span
                            key={scope}
                            className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-300"
                          >
                            {scope}
                          </span>
                        ))}
                      </div>
                    )}

                    {conn.lastError && (
                      <div className="p-2 rounded-lg bg-rose-950/35 border border-rose-800/60 text-[11px] text-rose-300 flex items-center gap-2">
                        <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span>{conn.lastError}</span>
                      </div>
                    )}
                  </div>

                  {canManageOrgSettings && (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800/80 flex-wrap">
                      {conn.status !== 'DISCONNECTED' ? (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => handleDisconnect(conn)}
                          icon={<Unplug className="w-3.5 h-3.5" />}
                        >
                          Disconnect
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => handleReconnect(conn)}
                          icon={<RotateCcw className="w-3.5 h-3.5" />}
                        >
                          Reconnect
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => {
                          setRotateTarget(conn);
                          setRotateSecretValue('');
                          setRotateError(null);
                        }}
                        icon={<KeyRound className="w-3.5 h-3.5" />}
                      >
                        Rotate Key
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleDeleteConnection(conn)}
                        icon={<Trash2 className="w-3.5 h-3.5" />}
                      >
                        Remove
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Integration Catalog by Category (A - F) */}
      {loading ? (
        <div className="p-12 rounded-xl bg-zinc-900/30 border border-zinc-800/80 flex items-center justify-center gap-2.5 text-xs text-zinc-400 font-mono">
          <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
          Loading SkyOps Integration Catalog...
        </div>
      ) : groupedCategories.length === 0 ? (
        <div className="p-10 rounded-xl bg-zinc-900/30 border border-zinc-800/80 text-center space-y-3">
          <Search className="w-7 h-7 text-zinc-500 mx-auto" />
          <div className="text-sm font-semibold text-zinc-200">No integrations match your current filters</div>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Try clearing your search term or switching category and status filters to explore all {providers.length || 19} DevOps integrations.
          </p>
          <Button type="button" variant="secondary" size="sm" onClick={handleResetFilters}>
            Reset Search & Filters
          </Button>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedCategories.map(({ category, items }) => (
            <section key={category.id} className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-zinc-800/80 pb-2">
                <div>
                  <h4 className="text-xs font-bold font-mono uppercase tracking-wider text-zinc-100">
                    {category.code}. {category.label}
                  </h4>
                  <p className="text-[11px] text-zinc-400">{category.description}</p>
                </div>
                <span className="text-[11px] font-mono text-zinc-500">
                  {items.length} {items.length === 1 ? 'provider' : 'providers'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {items.map((provider) => {
                  const providerConns = connectionsByProvider.get(provider.id) || [];
                  const effectiveStatus = getEffectiveProviderStatus(provider);
                  const statusMeta = LIFECYCLE_LABELS[effectiveStatus];
                  const isPlanned = provider.availability === 'PLANNED';

                  return (
                    <div
                      key={provider.id}
                      className="p-5 rounded-xl bg-zinc-950 border border-zinc-800/85 hover:border-zinc-700/90 transition-colors flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0">
                              <IntegrationIcon provider={provider.id} className="w-6 h-6" />
                            </div>
                            <div className="min-w-0">
                              <h5 className="text-sm font-semibold text-white truncate">{provider.name}</h5>
                              <div className="text-[11px] text-zinc-500 truncate">{provider.categoryLabel}</div>
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${statusMeta.className}`}>
                              {statusMeta.label}
                            </span>
                            {isPlanned && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-950/50 text-amber-300 border border-amber-800/60">
                                Not Yet Available
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="text-xs text-zinc-400 leading-relaxed">{provider.description}</p>

                        <div className="flex items-center gap-2 flex-wrap text-[10px] font-mono text-zinc-500">
                          {provider.supportsMultipleInstances && (
                            <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800">
                              Multi-Instance Ready
                            </span>
                          )}
                          {provider.supportsPrivateCollector && (
                            <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800">
                              Private Collector Capable
                            </span>
                          )}
                          {providerConns.length > 0 && (
                            <span className="px-2 py-0.5 rounded bg-emerald-950/40 text-emerald-300 border border-emerald-800/60">
                              {providerConns.length} Configured
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-zinc-800/70 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-zinc-500 truncate">
                          {isPlanned
                            ? provider.plannedPhase || 'Planned Connector'
                            : providerConns.length > 0
                            ? `${providerConns.length} active connection(s)`
                            : 'Ready to connect'}
                        </span>
                        <Button
                          type="button"
                          variant={providerConns.length > 0 || !isPlanned ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() => openProviderModal(provider)}
                          icon={
                            providerConns.length > 0 ? (
                              <Server className="w-3.5 h-3.5" />
                            ) : (
                              <Plus className="w-3.5 h-3.5" />
                            )
                          }
                        >
                          {providerConns.length > 0 ? 'Manage' : isPlanned ? 'View Readiness' : 'Connect'}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Provider Connect / Planned Readiness Modal */}
      <Modal
        isOpen={Boolean(activeProvider)}
        onClose={() => {
          if (!submitting) setActiveProvider(null);
        }}
        title={activeProvider ? `${activeProvider.name} Integration` : 'Integration'}
        maxWidth="lg"
      >
        {activeProvider && (
          <div className="space-y-5 text-xs font-sans">
            <div className="flex items-start gap-3 p-4 rounded-xl bg-zinc-950 border border-zinc-800">
              <div className="w-11 h-11 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0">
                <IntegrationIcon provider={activeProvider.id} className="w-7 h-7" />
              </div>
              <div className="space-y-1 flex-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-sm font-bold text-white">{activeProvider.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                      activeProvider.availability === 'AVAILABLE'
                        ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700/70'
                        : 'bg-amber-950/60 text-amber-300 border-amber-800/70'
                    }`}
                  >
                    {activeProvider.availability === 'AVAILABLE' ? 'Live Connector' : 'Planned — Not Yet Available'}
                  </span>
                </div>
                <p className="text-zinc-400 leading-relaxed">{activeProvider.description}</p>
              </div>
            </div>

            {activeProvider.availability === 'PLANNED' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-amber-950/25 border border-amber-800/60 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-amber-300">
                    <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Connector Authentication Not Yet Implemented</span>
                  </div>
                  <p className="text-zinc-300 leading-relaxed">{activeProvider.availabilityMessage}</p>
                  <p className="text-zinc-400 leading-relaxed">
                    SkyOps does not simulate fake connected states or collect credentials for unimplemented connectors. Organization schema, encrypted vault isolation, audit trails, and connector interfaces are in place for upcoming rollout.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
                    <div className="font-mono text-[11px] uppercase text-zinc-400 font-semibold flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-sky-400" />
                      Supported Auth Methods
                    </div>
                    <ul className="space-y-1 text-zinc-300 font-mono text-[11px]">
                      {activeProvider.supportedAuthMethods.map((m) => (
                        <li key={m}>• {AUTH_METHOD_LABELS[m] || m}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
                    <div className="font-mono text-[11px] uppercase text-zinc-400 font-semibold flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                      Least-Privilege Scopes
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeProvider.recommendedScopes.map((s) => (
                        <span
                          key={s}
                          className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-300"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 flex items-start gap-2.5 text-[11px] text-zinc-400">
                  <Building2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    Target Workspace: <strong className="text-zinc-200">{currentOrg?.name}</strong>
                    {onboardingContext?.clusterName && (
                      <>
                        {' '}
                        · Onboarding Cluster: <strong className="text-sky-300">{onboardingContext.clusterName}</strong>
                      </>
                    )}
                    {activeProvider.supportsPrivateCollector && (
                      <span> · Supports outbound customer-hosted collectors for air-gapped or private VPC networks.</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-zinc-800">
                  {outboundTarget ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setActiveProvider(null);
                        outboundTarget();
                      }}
                      icon={<ArrowRight className="w-3.5 h-3.5" />}
                    >
                      Configure Outbound Webhooks Today
                    </Button>
                  ) : (
                    <span />
                  )}
                  <Button type="button" variant="primary" size="sm" onClick={() => setActiveProvider(null)}>
                    Close
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleConnectSubmit} className="space-y-4">
                {modalError && (
                  <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800 text-rose-200 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{modalError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-300 font-medium mb-1">Connection Display Name</label>
                    <input
                      type="text"
                      required
                      value={connectDisplayName}
                      onChange={(e) => setConnectDisplayName(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 font-medium mb-1">Authentication Method</label>
                    <select
                      value={connectAuthMethod}
                      onChange={(e) => setConnectAuthMethod(e.target.value as IntegrationAuthMethod)}
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-zinc-100"
                    >
                      {activeProvider.supportedAuthMethods.map((m) => (
                        <option key={m} value={m}>
                          {AUTH_METHOD_LABELS[m] || m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-300 font-medium mb-1">Account / Project / Workspace ID</label>
                    <input
                      type="text"
                      required
                      value={connectAccountId}
                      onChange={(e) => setConnectAccountId(e.target.value)}
                      placeholder="e.g., 123456789012 or org-slug"
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-zinc-100 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 font-medium mb-1">Account / Workspace Name</label>
                    <input
                      type="text"
                      required
                      value={connectAccountName}
                      onChange={(e) => setConnectAccountName(e.target.value)}
                      placeholder="e.g., Production Cloud Account"
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-zinc-100"
                    />
                  </div>
                </div>

                {activeProvider.supportsPrivateCollector && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-zinc-300 font-medium mb-1">Collector Transport</label>
                      <select
                        value={connectCollectorMode}
                        onChange={(e) => setConnectCollectorMode(e.target.value as IntegrationCollectorMode)}
                        className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-zinc-100"
                      >
                        <option value="CLOUD_API">SkyOps Cloud API (Standard)</option>
                        <option value="CUSTOMER_HOSTED_COLLECTOR">Customer-Hosted Collector (Private VPC)</option>
                      </select>
                    </div>
                    {connectCollectorMode === 'CUSTOMER_HOSTED_COLLECTOR' && (
                      <div>
                        <label className="block text-zinc-300 font-medium mb-1">Private Collector Endpoint (HTTPS)</label>
                        <input
                          type="url"
                          required
                          value={connectCollectorEndpoint}
                          onChange={(e) => setConnectCollectorEndpoint(e.target.value)}
                          placeholder="https://collector.internal.example.com"
                          className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-zinc-100 font-mono"
                        />
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-zinc-300 font-medium mb-1">
                    Credential / Access Secret (Encrypted Server-Side)
                  </label>
                  <input
                    type="password"
                    required
                    value={connectSecretToken}
                    onChange={(e) => setConnectSecretToken(e.target.value)}
                    placeholder="Enter scoped token or role credential"
                    className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-zinc-100 font-mono"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-800">
                  <Button type="button" variant="secondary" size="sm" onClick={() => setActiveProvider(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="sm" disabled={submitting || !canManageOrgSettings}>
                    {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Sparkles className="w-3.5 h-3.5 mr-1.5" />}
                    Connect Provider
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </Modal>

      {/* Credential Rotation / Reconnect Modal */}
      <Modal
        isOpen={Boolean(rotateTarget)}
        onClose={() => {
          if (!rotating) setRotateTarget(null);
        }}
        title={rotateTarget ? `Rotate Credential — ${rotateTarget.displayName}` : 'Rotate Credential'}
        maxWidth="md"
      >
        {rotateTarget && (
          <form onSubmit={handleRotateSubmit} className="space-y-4 text-xs font-sans">
            <p className="text-zinc-400 leading-relaxed">
              Provide a new least-privilege token or secret for <strong className="text-white">{rotateTarget.displayName}</strong>. The server encrypts the credential with AES-256-GCM bound to your organization and increments the key version.
            </p>
            {rotateError && (
              <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-800 text-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{rotateError}</span>
              </div>
            )}
            <div>
              <label className="block text-zinc-300 font-medium mb-1">New Credential / Token</label>
              <input
                type="password"
                required
                value={rotateSecretValue}
                onChange={(e) => setRotateSecretValue(e.target.value)}
                placeholder="Enter new credential"
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-zinc-100 font-mono"
                autoFocus
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-800">
              <Button type="button" variant="secondary" size="sm" onClick={() => setRotateTarget(null)} disabled={rotating}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={rotating || !rotateSecretValue.trim()}>
                {rotating ? 'Rotating...' : rotateTarget.status === 'DISCONNECTED' ? 'Rotate & Reconnect' : 'Rotate Credential'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
