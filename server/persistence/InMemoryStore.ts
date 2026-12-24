import {
  Cluster,
  Incident,
  IncidentNote,
  KubernetesResource,
  Organization,
  OrgInvitation,
  OrgMember,
  RemediationAction,
  RemediationPolicy,
  SkyOpsAIAnalysis,
  StructuredRemediation,
  SupportTicket,
  TimelineEvent,
  User,
  UserNotificationSettings,
  Subscription,
  Invoice,
  MetricHistoryPoint,
  StoredArtifact,
  StoredArtifactFilters,
  StoredArtifactLifecycleStatus,
  StorageUsageSummary,
  StorageCategory,
  IntegrationConnection,
  IntegrationCredentialReference,
  IntegrationSyncState,
  IntegrationResource,
  IntegrationResourceRelationship
} from '../../src/types/index';
import { LogQueryFilter, LogRecord } from '../../src/types/logs';
import {
  AuditEvent,
  AuditQueryFilters,
  PaginatedResult,
  WebhookConfig,
  WebhookDeliveryRecord,
  OrgUsageSummary
} from '../repositories/types';
import { ClusterResourcesRecord, ClusterTokenRecord, IPersistenceStore } from './types';

export class InMemoryStore implements IPersistenceStore {
  public readonly providerName = 'memory';

  private users: Map<string, User> = new Map();
  private userNotificationSettings: Map<string, UserNotificationSettings> = new Map();
  private organizations: Map<string, Organization> = new Map();
  private members: Map<string, OrgMember[]> = new Map(); // orgId -> members
  private invitations: Map<string, OrgInvitation> = new Map(); // id -> OrgInvitation
  private supportTickets: Map<string, SupportTicket> = new Map(); // id -> SupportTicket
  private clusters: Map<string, Cluster> = new Map(); // clusterId -> Cluster
  private logs: Map<string, LogRecord[]> = new Map(); // orgId -> LogRecord[]
  private clusterTokens: Map<string, ClusterTokenRecord> = new Map(); // tokenHash -> Record
  private clusterResources: Map<string, ClusterResourcesRecord> = new Map(); // clusterId -> Record
  private clusterMetricHistory: Map<string, { clusterId: string; orgId: string; history: MetricHistoryPoint[] }> = new Map();
  private incidents: Map<string, Incident> = new Map(); // incidentId -> Incident
  private incidentTimeline: Map<string, TimelineEvent[]> = new Map(); // incidentId -> events
  private incidentNotes: Map<string, IncidentNote[]> = new Map(); // incidentId -> notes
  private remediations: Map<string, { incidentId: string; orgId: string; remediation: StructuredRemediation }> = new Map();
  private remediationActions: Map<string, RemediationAction> = new Map(); // actionId -> action
  private aiAnalyses: Map<string, { incidentId: string; orgId: string; analysis: SkyOpsAIAnalysis }> = new Map();
  private policies: Map<string, RemediationPolicy> = new Map(); // policyId -> Policy
  private auditEvents: AuditEvent[] = [];
  private webhooks: Map<string, WebhookConfig> = new Map(); // webhookId -> WebhookConfig
  private webhookDeliveries: WebhookDeliveryRecord[] = [];
  private subscriptions: Map<string, Subscription> = new Map(); // orgId -> Subscription
  private invoices: Map<string, Invoice> = new Map(); // invoiceId -> Invoice
  private usage: Map<string, OrgUsageSummary> = new Map(); // `${orgId}_${period}` -> Summary
  private processedWebhookIds: Set<string> = new Set();
  private storedArtifacts: Map<string, StoredArtifact> = new Map(); // artifactId -> StoredArtifact
  private integrationConnections: Map<string, IntegrationConnection> = new Map();
  private integrationCredentialRefs: Map<string, IntegrationCredentialReference> = new Map();
  private integrationSyncStates: Map<string, IntegrationSyncState> = new Map();
  private integrationResources: Map<string, IntegrationResource> = new Map();
  private integrationRelationships: Map<string, IntegrationResourceRelationship> = new Map();

  public async init(): Promise<void> {
    // In-memory initialized cleanly
  }

  public async close(): Promise<void> {
    // No-op for in-memory
  }

  public async isHealthy(): Promise<boolean> {
    return true;
  }

  // --- Users ---
  public async getUser(userId: string): Promise<User | null> {
    return this.users.get(userId) || null;
  }

  public async upsertUser(user: User): Promise<User> {
    const existing = this.users.get(user.id);
    const updated: User = {
      ...existing,
      ...user
    };
    this.users.set(user.id, updated);
    return updated;
  }

  public async listUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  // --- User Notification Settings ---
  public async getUserNotificationSettings(userId: string): Promise<UserNotificationSettings | null> {
    return this.userNotificationSettings.get(userId) || null;
  }

  public async saveUserNotificationSettings(userId: string, settings: UserNotificationSettings): Promise<void> {
    this.userNotificationSettings.set(userId, { ...settings });
  }

  // --- Organizations ---
  public async getOrganization(orgId: string): Promise<Organization | null> {
    return this.organizations.get(orgId) || null;
  }

  public async upsertOrganization(org: Organization): Promise<Organization> {
    const existing = this.organizations.get(org.id);
    const updated: Organization = {
      ...existing,
      ...org,
      createdAt: existing?.createdAt || org.createdAt || Date.now()
    };
    this.organizations.set(org.id, updated);
    return updated;
  }

  public async listOrganizations(): Promise<Organization[]> {
    return Array.from(this.organizations.values());
  }

  public async deleteOrganization(orgId: string): Promise<boolean> {
    const deleted = this.organizations.delete(orgId);
    this.members.delete(orgId);
    for (const [id, conn] of this.integrationConnections.entries()) {
      if (conn.orgId === orgId) this.integrationConnections.delete(id);
    }
    for (const [id, ref] of this.integrationCredentialRefs.entries()) {
      if (ref.orgId === orgId) this.integrationCredentialRefs.delete(id);
    }
    for (const [id, st] of this.integrationSyncStates.entries()) {
      if (st.orgId === orgId) this.integrationSyncStates.delete(id);
    }
    for (const [id, res] of this.integrationResources.entries()) {
      if (res.orgId === orgId) this.integrationResources.delete(id);
    }
    for (const [id, rel] of this.integrationRelationships.entries()) {
      if (rel.orgId === orgId) this.integrationRelationships.delete(id);
    }
    return deleted;
  }

  // --- Organization Memberships ---
  public async getOrgMembers(orgId: string): Promise<OrgMember[]> {
    return this.members.get(orgId) || [];
  }

  public async setOrgMembers(orgId: string, members: OrgMember[]): Promise<void> {
    this.members.set(orgId, [...members]);
  }

  public async addOrgMember(orgId: string, member: OrgMember): Promise<OrgMember> {
    const current = this.members.get(orgId) || [];
    const index = current.findIndex((m) => m.userId === member.userId);
    if (index >= 0) {
      current[index] = member;
    } else {
      current.push(member);
    }
    this.members.set(orgId, current);
    return member;
  }

  public async removeOrgMember(orgId: string, userId: string): Promise<boolean> {
    const current = this.members.get(orgId) || [];
    const filtered = current.filter((m) => m.userId !== userId);
    if (filtered.length === current.length) return false;
    this.members.set(orgId, filtered);
    return true;
  }

  public async getUserOrganizations(userId: string, email?: string): Promise<Organization[]> {
    const orgIds = new Set<string>();
    for (const [orgId, members] of this.members.entries()) {
      if (
        members.some(
          (m) => m.userId === userId || (email && m.email.toLowerCase() === email.toLowerCase())
        )
      ) {
        orgIds.add(orgId);
      }
    }
    const result: Organization[] = [];
    for (const id of orgIds) {
      const org = this.organizations.get(id);
      if (org) result.push(org);
    }
    return result;
  }

  // --- Invitations ---
  public async getInvitation(invitationId: string): Promise<OrgInvitation | null> {
    return this.invitations.get(invitationId) || null;
  }

  public async getInvitationByToken(token: string): Promise<OrgInvitation | null> {
    for (const inv of this.invitations.values()) {
      if (inv.token === token) return inv;
    }
    return null;
  }

  public async listOrgInvitations(orgId: string): Promise<OrgInvitation[]> {
    return Array.from(this.invitations.values()).filter((i) => i.orgId === orgId);
  }

  public async saveInvitation(invitation: OrgInvitation): Promise<OrgInvitation> {
    this.invitations.set(invitation.id, { ...invitation });
    return invitation;
  }

  public async deleteInvitation(invitationId: string): Promise<boolean> {
    return this.invitations.delete(invitationId);
  }

  // --- Support Tickets ---
  public async getSupportTicket(ticketId: string): Promise<SupportTicket | null> {
    return this.supportTickets.get(ticketId) || null;
  }

  public async listSupportTickets(orgId: string): Promise<SupportTicket[]> {
    return Array.from(this.supportTickets.values()).filter((t) => t.orgId === orgId);
  }

  public async saveSupportTicket(ticket: SupportTicket): Promise<SupportTicket> {
    this.supportTickets.set(ticket.id, { ...ticket });
    return ticket;
  }

  // --- Clusters ---
  public async getCluster(clusterId: string, orgId?: string): Promise<Cluster | null> {
    const cluster = this.clusters.get(clusterId);
    if (!cluster) return null;
    if (orgId && cluster.orgId !== orgId) return null;
    return cluster;
  }

  public async listClusters(orgId?: string): Promise<Cluster[]> {
    const all = Array.from(this.clusters.values());
    if (orgId) return all.filter((c) => c.orgId === orgId);
    return all;
  }

  public async upsertCluster(cluster: Cluster): Promise<Cluster> {
    this.clusters.set(cluster.id, { ...cluster });
    return cluster;
  }

  public async deleteCluster(clusterId: string, orgId: string): Promise<boolean> {
    const cluster = this.clusters.get(clusterId);
    if (!cluster || cluster.orgId !== orgId) return false;
    this.clusters.delete(clusterId);
    this.clusterResources.delete(clusterId);
    // Delete corresponding cluster tokens
    for (const [hash, record] of this.clusterTokens.entries()) {
      if (record.clusterId === clusterId) {
        this.clusterTokens.delete(hash);
      }
    }
    return true;
  }

  // --- Cluster Tokens ---
  public async getClusterTokenByHash(tokenHash: string): Promise<ClusterTokenRecord | null> {
    return this.clusterTokens.get(tokenHash) || null;
  }

  public async listClusterTokens(clusterId?: string, orgId?: string): Promise<ClusterTokenRecord[]> {
    let list = Array.from(this.clusterTokens.values()).map(r => ({ ...r }));
    if (clusterId) {
      list = list.filter(r => r.clusterId === clusterId);
    }
    if (orgId) {
      list = list.filter(r => r.orgId === orgId);
    }
    return list;
  }

  public async saveClusterToken(record: ClusterTokenRecord): Promise<void> {
    this.clusterTokens.set(record.tokenHash, { ...record });
  }

  public async deleteClusterToken(tokenHash: string): Promise<boolean> {
    return this.clusterTokens.delete(tokenHash);
  }

  // --- Cluster Resources ---
  public async getClusterResources(clusterId: string, orgId?: string): Promise<KubernetesResource[]> {
    const record = this.clusterResources.get(clusterId);
    if (!record) return [];
    if (orgId && record.orgId !== orgId) return [];
    return record.resources;
  }

  public async saveClusterResources(clusterId: string, orgId: string, resources: KubernetesResource[]): Promise<void> {
    this.clusterResources.set(clusterId, {
      clusterId,
      orgId,
      resources: [...resources],
      updatedAt: Date.now()
    });
  }

  // --- Cluster Metric History ---
  public async getClusterMetricHistory(clusterId: string, orgId?: string): Promise<MetricHistoryPoint[]> {
    const record = this.clusterMetricHistory.get(clusterId);
    if (!record) return [];
    if (orgId && record.orgId !== orgId) return [];
    return record.history;
  }

  public async saveClusterMetricHistory(clusterId: string, orgId: string, history: MetricHistoryPoint[]): Promise<void> {
    this.clusterMetricHistory.set(clusterId, {
      clusterId,
      orgId,
      history: [...history]
    });
  }

  // --- Incidents ---
  public async getIncident(incidentId: string, orgId?: string): Promise<Incident | null> {
    const inc = this.incidents.get(incidentId);
    if (!inc) return null;
    if (orgId && inc.orgId !== orgId) return null;
    return inc;
  }

  public async listIncidents(orgId?: string, clusterId?: string): Promise<Incident[]> {
    let list = Array.from(this.incidents.values());
    if (orgId) list = list.filter((i) => i.orgId === orgId);
    if (clusterId) list = list.filter((i) => i.clusterId === clusterId);
    return list;
  }

  public async upsertIncident(incident: Incident): Promise<Incident> {
    this.incidents.set(incident.id, { ...incident });
    return incident;
  }

  public async deleteIncident(incidentId: string, orgId: string): Promise<boolean> {
    const inc = this.incidents.get(incidentId);
    if (!inc || inc.orgId !== orgId) return false;
    this.incidents.delete(incidentId);
    this.incidentTimeline.delete(incidentId);
    this.incidentNotes.delete(incidentId);
    this.remediations.delete(incidentId);
    this.aiAnalyses.delete(incidentId);
    return true;
  }

  // --- Incident Timeline ---
  public async getIncidentTimeline(incidentId: string, _orgId?: string): Promise<TimelineEvent[]> {
    return this.incidentTimeline.get(incidentId) || [];
  }

  public async addTimelineEvent(incidentId: string, event: TimelineEvent, _orgId: string): Promise<TimelineEvent> {
    const current = this.incidentTimeline.get(incidentId) || [];
    current.push(event);
    this.incidentTimeline.set(incidentId, current);
    return event;
  }

  public async setIncidentTimeline(incidentId: string, events: TimelineEvent[], _orgId: string): Promise<void> {
    this.incidentTimeline.set(incidentId, [...events]);
  }

  // --- Incident Notes ---
  public async getIncidentNotes(incidentId: string, _orgId?: string): Promise<IncidentNote[]> {
    return this.incidentNotes.get(incidentId) || [];
  }

  public async addIncidentNote(incidentId: string, note: IncidentNote, _orgId: string): Promise<IncidentNote> {
    const current = this.incidentNotes.get(incidentId) || [];
    current.push(note);
    this.incidentNotes.set(incidentId, current);
    return note;
  }

  public async deleteIncidentNote(incidentId: string, noteId: string, _orgId: string): Promise<boolean> {
    const current = this.incidentNotes.get(incidentId) || [];
    const filtered = current.filter((n) => n.id !== noteId);
    if (filtered.length === current.length) return false;
    this.incidentNotes.set(incidentId, filtered);
    return true;
  }

  // --- Remediations ---
  public async getRemediation(incidentId: string, orgId?: string): Promise<StructuredRemediation | null> {
    const rec = this.remediations.get(incidentId);
    if (!rec) return null;
    if (orgId && rec.orgId !== orgId) return null;
    return rec.remediation;
  }

  public async saveRemediation(incidentId: string, remediation: StructuredRemediation, orgId: string): Promise<void> {
    this.remediations.set(incidentId, { incidentId, orgId, remediation: { ...remediation } });
  }

  // --- Remediation Actions ---
  public async getRemediationAction(actionId: string, orgId?: string): Promise<RemediationAction | null> {
    const act = this.remediationActions.get(actionId);
    if (!act) return null;
    if (orgId && act.orgId !== orgId) return null;
    return act;
  }

  public async listRemediationActions(orgId?: string, incidentId?: string): Promise<RemediationAction[]> {
    let list = Array.from(this.remediationActions.values());
    if (orgId) list = list.filter((a) => a.orgId === orgId);
    if (incidentId) list = list.filter((a) => a.incidentId === incidentId);
    return list;
  }

  public async saveRemediationAction(action: RemediationAction): Promise<RemediationAction> {
    this.remediationActions.set(action.id, { ...action });
    return action;
  }

  // --- AI Analyses ---
  public async getAIAnalysis(incidentId: string, orgId?: string): Promise<SkyOpsAIAnalysis | null> {
    const rec = this.aiAnalyses.get(incidentId);
    if (!rec) return null;
    if (orgId && rec.orgId !== orgId) return null;
    return rec.analysis;
  }

  public async saveAIAnalysis(incidentId: string, analysis: SkyOpsAIAnalysis, orgId: string): Promise<void> {
    this.aiAnalyses.set(incidentId, { incidentId, orgId, analysis: { ...analysis } });
  }

  // --- Policies ---
  public async getPolicy(policyId: string, orgId?: string): Promise<RemediationPolicy | null> {
    const pol = this.policies.get(policyId);
    if (!pol) return null;
    if (orgId && pol.orgId !== orgId) return null;
    return pol;
  }

  public async listPolicies(orgId: string): Promise<RemediationPolicy[]> {
    return Array.from(this.policies.values()).filter((p) => p.orgId === orgId);
  }

  public async savePolicy(policy: RemediationPolicy): Promise<RemediationPolicy> {
    const policyId = (policy as any).id || (policy.clusterId ? `${policy.orgId}_${policy.clusterId}` : policy.orgId);
    this.policies.set(policyId, { ...policy });
    return policy;
  }

  public async deletePolicy(policyId: string, orgId: string): Promise<boolean> {
    const pol = this.policies.get(policyId);
    if (!pol || pol.orgId !== orgId) return false;
    return this.policies.delete(policyId);
  }

  // --- Audit Events ---
  public async recordAuditEvent(event: AuditEvent): Promise<AuditEvent> {
    this.auditEvents.push({ ...event });
    return event;
  }

  public async queryAuditEvents(filters: AuditQueryFilters): Promise<PaginatedResult<AuditEvent>> {
    let list = this.auditEvents.filter((e) => e.orgId === filters.orgId);
    if (filters.actorId) list = list.filter((e) => e.actorId === filters.actorId);
    if (filters.actorType) {
      const targetType = filters.actorType.toUpperCase();
      list = list.filter((e) => {
        const itemType = (e.actorType || '').toUpperCase();
        if (targetType === 'USER' || targetType === 'HUMAN') {
          return itemType === 'USER' || itemType === 'HUMAN';
        }
        return itemType === targetType;
      });
    }
    if (filters.action) list = list.filter((e) => e.action.toLowerCase() === filters.action?.toLowerCase());
    if (filters.resourceType) list = list.filter((e) => e.resourceType.toUpperCase() === filters.resourceType?.toUpperCase());
    if (filters.resourceId) list = list.filter((e) => e.resourceId === filters.resourceId);
    if (filters.result) list = list.filter((e) => e.result === filters.result);
    if (filters.fromTimestamp) list = list.filter((e) => e.timestamp >= filters.fromTimestamp!);
    if (filters.toTimestamp) list = list.filter((e) => e.timestamp <= filters.toTimestamp!);
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (e) =>
          (e.action && e.action.toLowerCase().includes(q)) ||
          (e.actorName && e.actorName.toLowerCase().includes(q)) ||
          (e.actorId && e.actorId.toLowerCase().includes(q)) ||
          (e.resourceId && e.resourceId.toLowerCase().includes(q)) ||
          (e.resourceType && e.resourceType.toLowerCase().includes(q)) ||
          (e.details && JSON.stringify(e.details).toLowerCase().includes(q))
      );
    }

    // Newest first
    list.sort((a, b) => b.timestamp - a.timestamp);

    const total = list.length;
    const page = Math.max(1, filters.page || 1);
    const limit = Math.max(1, Math.min(100, filters.limit || 50));
    const totalPages = Math.ceil(total / limit) || 1;
    const startIndex = (page - 1) * limit;
    const items = list.slice(startIndex, startIndex + limit);

    return { items, total, page, totalPages, limit };
  }

  // --- Webhooks ---
  public async getWebhook(webhookId: string, orgId?: string): Promise<WebhookConfig | null> {
    const wh = this.webhooks.get(webhookId);
    if (!wh) return null;
    if (orgId && wh.orgId !== orgId) return null;
    return wh;
  }

  public async listWebhooks(orgId: string): Promise<WebhookConfig[]> {
    return Array.from(this.webhooks.values()).filter((w) => w.orgId === orgId);
  }

  public async saveWebhook(webhook: WebhookConfig): Promise<WebhookConfig> {
    this.webhooks.set(webhook.id, { ...webhook });
    return webhook;
  }

  public async deleteWebhook(webhookId: string, orgId: string): Promise<boolean> {
    const wh = this.webhooks.get(webhookId);
    if (!wh || wh.orgId !== orgId) return false;
    return this.webhooks.delete(webhookId);
  }

  // --- Webhook Deliveries ---
  public async recordWebhookDelivery(delivery: WebhookDeliveryRecord): Promise<WebhookDeliveryRecord> {
    this.webhookDeliveries.push({ ...delivery });
    if (this.webhookDeliveries.length > 5000) {
      this.webhookDeliveries.splice(0, this.webhookDeliveries.length - 5000);
    }
    return delivery;
  }

  public async listWebhookDeliveries(orgId: string, webhookId?: string, limit = 100): Promise<WebhookDeliveryRecord[]> {
    let list = this.webhookDeliveries.filter((d) => d.orgId === orgId);
    if (webhookId) list = list.filter((d) => d.webhookId === webhookId);
    list.sort((a, b) => b.timestamp - a.timestamp);
    return list.slice(0, limit);
  }

  // --- Subscriptions & Invoices ---
  public async getSubscription(orgId: string): Promise<Subscription | null> {
    return this.subscriptions.get(orgId) || null;
  }

  public async saveSubscription(subscription: Subscription): Promise<Subscription> {
    const orgId = subscription.organizationId || (subscription as any).orgId;
    this.subscriptions.set(orgId, { ...subscription });
    return subscription;
  }

  public async getInvoice(invoiceId: string, orgId?: string): Promise<Invoice | null> {
    const inv = this.invoices.get(invoiceId);
    if (!inv) return null;
    const invOrg = inv.organizationId || (inv as any).orgId;
    if (orgId && invOrg !== orgId) return null;
    return inv;
  }

  public async listInvoices(orgId: string): Promise<Invoice[]> {
    return Array.from(this.invoices.values()).filter((i) => {
      const invOrg = i.organizationId || (i as any).orgId;
      return invOrg === orgId;
    });
  }

  public async saveInvoice(invoice: Invoice): Promise<Invoice> {
    this.invoices.set(invoice.id, { ...invoice });
    return invoice;
  }

  // --- Usage Summaries ---
  public async getUsage(orgId: string, period: string): Promise<OrgUsageSummary | null> {
    const key = `${orgId}_${period}`;
    return this.usage.get(key) || null;
  }

  public async saveUsage(summary: OrgUsageSummary): Promise<void> {
    const key = `${summary.orgId}_${summary.period}`;
    this.usage.set(key, { ...summary });
  }

  // --- Processed Webhook IDs ---
  public async isWebhookProcessed(webhookId: string): Promise<boolean> {
    return this.processedWebhookIds.has(webhookId);
  }

  public async markWebhookProcessed(webhookId: string): Promise<void> {
    this.processedWebhookIds.add(webhookId);
  }

  // --- Stored Artifacts ---
  public async saveStoredArtifact(artifact: StoredArtifact): Promise<StoredArtifact> {
    this.storedArtifacts.set(artifact.id, { ...artifact });
    return artifact;
  }

  public async getStoredArtifact(orgId: string, id: string): Promise<StoredArtifact | null> {
    const artifact = this.storedArtifacts.get(id);
    if (!artifact || artifact.orgId !== orgId) {
      return null;
    }
    return { ...artifact };
  }

  public async listStoredArtifacts(
    orgId: string,
    filters?: StoredArtifactFilters
  ): Promise<PaginatedResult<StoredArtifact>> {
    let list = Array.from(this.storedArtifacts.values()).filter((a) => a.orgId === orgId);

    if (filters?.category) {
      list = list.filter((a) => a.category === filters.category);
    }
    if (filters?.lifecycleStatus) {
      list = list.filter((a) => a.lifecycleStatus === filters.lifecycleStatus);
    }
    if (filters?.fromTimestamp) {
      list = list.filter((a) => a.createdAt >= filters.fromTimestamp!);
    }
    if (filters?.toTimestamp) {
      list = list.filter((a) => a.createdAt <= filters.toTimestamp!);
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (a) =>
          a.filename.toLowerCase().includes(q) ||
          a.storagePath.toLowerCase().includes(q) ||
          (a.tags && a.tags.some((t) => t.toLowerCase().includes(q)))
      );
    }

    // Newest first
    list.sort((a, b) => b.createdAt - a.createdAt);

    const total = list.length;
    const offset = filters?.offset || 0;
    const limit = filters?.limit || 50;
    const items = list.slice(offset, offset + limit);

    return {
      items,
      total,
      page: Math.floor(offset / limit) + 1,
      limit,
      totalPages: Math.ceil(total / limit)
    };
  }

  public async updateStoredArtifactStatus(
    orgId: string,
    id: string,
    status: StoredArtifactLifecycleStatus
  ): Promise<StoredArtifact | null> {
    const artifact = this.storedArtifacts.get(id);
    if (!artifact || artifact.orgId !== orgId) {
      return null;
    }
    const updated: StoredArtifact = {
      ...artifact,
      lifecycleStatus: status,
      updatedAt: Date.now()
    };
    this.storedArtifacts.set(id, updated);
    return updated;
  }

  public async deleteStoredArtifact(orgId: string, id: string): Promise<boolean> {
    const artifact = this.storedArtifacts.get(id);
    if (!artifact || artifact.orgId !== orgId) {
      return false;
    }
    return this.storedArtifacts.delete(id);
  }

  public async getStorageUsageSummary(orgId: string): Promise<StorageUsageSummary> {
    const artifacts = Array.from(this.storedArtifacts.values()).filter(
      (a) => a.orgId === orgId && a.lifecycleStatus !== 'DELETED'
    );

    const categories: StorageCategory[] = [
      'audit-exports',
      'incident-artifacts',
      'remediation-manifests',
      'cluster-snapshots',
      'ai-diagnostics',
      'user-uploads'
    ];

    const categoryBreakdown: Record<StorageCategory, { sizeBytes: number; count: number }> = {
      'audit-exports': { sizeBytes: 0, count: 0 },
      'incident-artifacts': { sizeBytes: 0, count: 0 },
      'remediation-manifests': { sizeBytes: 0, count: 0 },
      'cluster-snapshots': { sizeBytes: 0, count: 0 },
      'ai-diagnostics': { sizeBytes: 0, count: 0 },
      'user-uploads': { sizeBytes: 0, count: 0 }
    };

    let totalSizeBytes = 0;
    let totalArtifactsCount = 0;

    for (const art of artifacts) {
      totalSizeBytes += art.sizeBytes;
      totalArtifactsCount += 1;
      if (categoryBreakdown[art.category]) {
        categoryBreakdown[art.category].sizeBytes += art.sizeBytes;
        categoryBreakdown[art.category].count += 1;
      }
    }

    return {
      orgId,
      totalSizeBytes,
      totalArtifactsCount,
      categoryBreakdown,
      lastUpdatedAt: Date.now()
    };
  }

  // --- Operational Kubernetes Logs ---
  public async saveLogRecords(orgId: string, clusterId: string, records: LogRecord[]): Promise<void> {
    if (!records || records.length === 0) return;
    const existing = this.logs.get(orgId) || [];
    const existingMap = new Map(existing.map((r) => [r.id, r]));

    for (const r of records) {
      existingMap.set(r.id, {
        ...r,
        clusterId: r.clusterId || clusterId
      });
    }

    const updated = Array.from(existingMap.values());
    updated.sort((a, b) => b.timestampMs - a.timestampMs);
    // Keep bounded in-memory buffer (e.g. 15,000 records per org in dev/test)
    if (updated.length > 15000) {
      this.logs.set(orgId, updated.slice(0, 15000));
    } else {
      this.logs.set(orgId, updated);
    }
  }

  public async queryLogRecords(orgId: string, filter: LogQueryFilter): Promise<{ records: LogRecord[]; totalMatches: number }> {
    const list = this.logs.get(orgId) || [];
    let matches = list;

    if (filter.clusterId && filter.clusterId !== 'all') {
      matches = matches.filter((r) => r.clusterId === filter.clusterId);
    }
    if (filter.namespace && filter.namespace !== 'all') {
      matches = matches.filter((r) => r.namespace.toLowerCase() === filter.namespace!.toLowerCase());
    }
    if (filter.workload && filter.workload !== 'all') {
      matches = matches.filter((r) => r.workload.toLowerCase() === filter.workload!.toLowerCase());
    }
    if (filter.podName && filter.podName !== 'all') {
      matches = matches.filter((r) => r.podName.toLowerCase() === filter.podName!.toLowerCase());
    }
    if (filter.container && filter.container !== 'all') {
      matches = matches.filter((r) => r.container.toLowerCase() === filter.container!.toLowerCase());
    }
    if (filter.nodeName && filter.nodeName !== 'all') {
      matches = matches.filter((r) => r.nodeName && r.nodeName.toLowerCase() === filter.nodeName!.toLowerCase());
    }
    if (filter.severity && filter.severity !== 'ALL' as any) {
      if (filter.severity === 'WARNINGS_AND_ERRORS' as any) {
        matches = matches.filter((r) => r.severity === 'WARN' || r.severity === 'ERROR' || r.severity === 'FATAL');
      } else if (filter.severity === 'ERRORS_ONLY' as any) {
        matches = matches.filter((r) => r.severity === 'ERROR' || r.severity === 'FATAL');
      } else {
        matches = matches.filter((r) => r.severity === filter.severity);
      }
    }
    if (filter.previous !== undefined) {
      matches = matches.filter((r) => Boolean(r.isPrevious) === filter.previous);
    }
    if (filter.startTimeMs) {
      matches = matches.filter((r) => r.timestampMs >= filter.startTimeMs!);
    }
    if (filter.endTimeMs) {
      matches = matches.filter((r) => r.timestampMs <= filter.endTimeMs!);
    }
    if (filter.sinceSeconds) {
      const cutoff = Date.now() - filter.sinceSeconds * 1000;
      matches = matches.filter((r) => r.timestampMs >= cutoff);
    }
    if (filter.search && filter.search.trim()) {
      const q = filter.search.toLowerCase();
      matches = matches.filter((r) => r.message.toLowerCase().includes(q) || r.raw.toLowerCase().includes(q));
    }

    const totalMatches = matches.length;
    const offset = Math.max(0, filter.offset || 0);
    const limitCount = Math.min(1000, Math.max(1, filter.limit || 100));
    const paginated = matches.slice(offset, offset + limitCount);

    return { records: paginated, totalMatches };
  }

  public async getLogRecordCount(orgId: string, clusterId?: string): Promise<number> {
    const list = this.logs.get(orgId) || [];
    if (!clusterId || clusterId === 'all') return list.length;
    return list.filter((r) => r.clusterId === clusterId).length;
  }

  public async deleteExpiredLogs(orgId: string, retentionDays: number): Promise<number> {
    if (retentionDays <= 0) return 0;
    const list = this.logs.get(orgId) || [];
    const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
    const kept = list.filter((r) => r.timestampMs >= cutoff);
    const deletedCount = list.length - kept.length;
    this.logs.set(orgId, kept);
    return deletedCount;
  }

  // --- Unified DevOps Integration Foundation ---
  public async listIntegrationConnections(orgId: string): Promise<IntegrationConnection[]> {
    return Array.from(this.integrationConnections.values())
      .filter((c) => c.orgId === orgId)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((c) => ({ ...c }));
  }

  public async getIntegrationConnection(connectionId: string, orgId?: string): Promise<IntegrationConnection | null> {
    const conn = this.integrationConnections.get(connectionId);
    if (!conn) return null;
    if (orgId && conn.orgId !== orgId) return null;
    return { ...conn };
  }

  public async saveIntegrationConnection(connection: IntegrationConnection): Promise<IntegrationConnection> {
    const copy = { ...connection };
    this.integrationConnections.set(connection.id, copy);
    return { ...copy };
  }

  public async deleteIntegrationConnection(connectionId: string, orgId: string): Promise<boolean> {
    const conn = this.integrationConnections.get(connectionId);
    if (!conn || conn.orgId !== orgId) return false;
    this.integrationConnections.delete(connectionId);
    this.integrationSyncStates.delete(connectionId);
    return true;
  }

  public async saveIntegrationCredentialRef(ref: IntegrationCredentialReference): Promise<IntegrationCredentialReference> {
    const copy = { ...ref };
    this.integrationCredentialRefs.set(ref.id, copy);
    return { ...copy };
  }

  public async getIntegrationCredentialRef(credRefId: string, orgId?: string): Promise<IntegrationCredentialReference | null> {
    const ref = this.integrationCredentialRefs.get(credRefId);
    if (!ref) return null;
    if (orgId && ref.orgId !== orgId) return null;
    return { ...ref };
  }

  public async deleteIntegrationCredentialRef(credRefId: string, orgId: string): Promise<boolean> {
    const ref = this.integrationCredentialRefs.get(credRefId);
    if (!ref || ref.orgId !== orgId) return false;
    return this.integrationCredentialRefs.delete(credRefId);
  }

  public async getIntegrationSyncState(connectionId: string, orgId?: string): Promise<IntegrationSyncState | null> {
    const st = this.integrationSyncStates.get(connectionId);
    if (!st) return null;
    if (orgId && st.orgId !== orgId) return null;
    return { ...st };
  }

  public async saveIntegrationSyncState(state: IntegrationSyncState): Promise<IntegrationSyncState> {
    const copy = { ...state };
    this.integrationSyncStates.set(state.connectionId, copy);
    return { ...copy };
  }

  public async listIntegrationResources(orgId: string, connectionId?: string): Promise<IntegrationResource[]> {
    return Array.from(this.integrationResources.values())
      .filter((r) => r.orgId === orgId && (!connectionId || r.connectionId === connectionId))
      .map((r) => ({ ...r }));
  }

  public async saveIntegrationResource(resource: IntegrationResource): Promise<IntegrationResource> {
    const copy = { ...resource };
    this.integrationResources.set(resource.id, copy);
    return { ...copy };
  }

  public async deleteIntegrationResourcesForConnection(connectionId: string, orgId: string): Promise<number> {
    let deleted = 0;
    for (const [id, res] of this.integrationResources.entries()) {
      if (res.orgId === orgId && res.connectionId === connectionId) {
        this.integrationResources.delete(id);
        deleted += 1;
      }
    }
    return deleted;
  }

  public async listResourceRelationships(orgId: string): Promise<IntegrationResourceRelationship[]> {
    return Array.from(this.integrationRelationships.values())
      .filter((r) => r.orgId === orgId)
      .map((r) => ({ ...r }));
  }

  public async saveResourceRelationship(rel: IntegrationResourceRelationship): Promise<IntegrationResourceRelationship> {
    const copy = { ...rel };
    this.integrationRelationships.set(rel.id, copy);
    return { ...copy };
  }
}
