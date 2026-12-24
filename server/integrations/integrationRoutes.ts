import express, { Response } from 'express';
import { z } from 'zod';
import {
  AuthenticatedUserRequest,
  requireOrgMembership,
  requirePermission,
  requireUserAuth
} from '../auth';
import { IntegrationProviderId } from '../../src/types/integrations';
import { integrationManager, IntegrationManager } from './integrationManager';
import { IntegrationValidationError, ProviderNotImplementedError } from './types';

const PROVIDER_VALUES = [
  'aws',
  'gcp',
  'azure',
  'github',
  'gitlab',
  'bitbucket',
  'jenkins',
  'github_actions',
  'gitlab_cicd',
  'argocd',
  'azure_devops',
  'docker',
  'terraform',
  'helm',
  'prometheus',
  'grafana',
  'datadog',
  'new_relic',
  'hashicorp_vault'
] as const;

const AUTH_METHOD_VALUES = [
  'IAM_ROLE',
  'OIDC_FEDERATION',
  'SERVICE_ACCOUNT',
  'OAUTH2',
  'GITHUB_APP',
  'API_TOKEN',
  'MUTUAL_TLS',
  'COLLECTOR_AGENT',
  'APP_ROLE'
] as const;

const CollectorEndpointSchema = z
  .string()
  .url('Collector endpoint must be a valid URL')
  .max(500)
  .refine((val) => {
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:' || (process.env.NODE_ENV !== 'production' && parsed.protocol === 'http:');
    } catch {
      return false;
    }
  }, 'Collector endpoint must use HTTPS');

const ConnectIntegrationSchema = z.object({
  provider: z.enum(PROVIDER_VALUES),
  displayName: z.string().min(2, 'Display name must be at least 2 characters').max(120),
  authMethod: z.enum(AUTH_METHOD_VALUES),
  accountId: z.string().min(1, 'Account or workspace identifier is required').max(160),
  accountName: z.string().min(1, 'Account display name is required').max(160),
  connectedOrganization: z.string().max(160).optional(),
  scopes: z.array(z.string().min(1).max(120)).max(50).optional(),
  credentials: z.record(z.string(), z.unknown()),
  collectorMode: z.enum(['CLOUD_API', 'CUSTOMER_HOSTED_COLLECTOR']).optional(),
  collectorEndpoint: CollectorEndpointSchema.optional(),
  linkedClusterId: z.string().max(100).optional(),
  environment: z.enum(['production', 'staging', 'development']).optional()
});

const ReconnectSchema = z.object({
  credentials: z.record(z.string(), z.unknown()).optional()
});

const RotateCredentialsSchema = z.object({
  credentials: z.record(z.string(), z.unknown()),
  scopes: z.array(z.string().min(1).max(120)).max(50).optional()
});

function handleIntegrationError(res: Response, err: any) {
  if (err instanceof ProviderNotImplementedError) {
    return res.status(501).json({
      error: err.message,
      code: err.code,
      provider: err.provider
    });
  }
  if (err instanceof IntegrationValidationError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code
    });
  }
  return res.status(500).json({
    error: err?.message || 'Unexpected integration error',
    code: 'INTEGRATION_INTERNAL_ERROR'
  });
}

export function createIntegrationRouter(manager: IntegrationManager = integrationManager) {
  const router = express.Router();

  /**
   * GET /api/v1/integrations/catalog
   * Returns all 6 categories and 19 supported/planned DevOps tool definitions.
   */
  router.get(
    '/api/v1/integrations/catalog',
    requireUserAuth,
    requireOrgMembership,
    requirePermission('integration.read'),
    (_req: AuthenticatedUserRequest, res: Response) => {
      const catalog = manager.getCatalog();
      res.json(catalog);
    }
  );

  /**
   * GET /api/v1/integrations/connections
   * Lists organization-scoped integration connections (never includes credential material).
   */
  router.get(
    '/api/v1/integrations/connections',
    requireUserAuth,
    requireOrgMembership,
    requirePermission('integration.read'),
    async (req: AuthenticatedUserRequest, res: Response) => {
      try {
        const connections = await manager.listConnections(req.orgId!);
        res.json({ connections });
      } catch (err: any) {
        handleIntegrationError(res, err);
      }
    }
  );

  /**
   * GET /api/v1/integrations/connections/:id
   * Fetches single organization-scoped integration connection.
   */
  router.get(
    '/api/v1/integrations/connections/:id',
    requireUserAuth,
    requireOrgMembership,
    requirePermission('integration.read'),
    async (req: AuthenticatedUserRequest, res: Response) => {
      try {
        const connection = await manager.getConnection(req.orgId!, req.params.id);
        if (!connection) {
          return res.status(404).json({ error: 'Integration connection not found' });
        }
        const syncState = await manager.getSyncState(req.orgId!, req.params.id);
        res.json({ connection, syncState });
      } catch (err: any) {
        handleIntegrationError(res, err);
      }
    }
  );

  /**
   * GET /api/v1/integrations/connections/:id/sync-state
   * Fetches synchronization state for an organization-scoped connection.
   */
  router.get(
    '/api/v1/integrations/connections/:id/sync-state',
    requireUserAuth,
    requireOrgMembership,
    requirePermission('integration.read'),
    async (req: AuthenticatedUserRequest, res: Response) => {
      try {
        const connection = await manager.getConnection(req.orgId!, req.params.id);
        if (!connection) {
          return res.status(404).json({ error: 'Integration connection not found' });
        }
        const syncState = await manager.getSyncState(req.orgId!, req.params.id);
        res.json({ syncState });
      } catch (err: any) {
        handleIntegrationError(res, err);
      }
    }
  );

  /**
   * POST /api/v1/integrations/connections
   * Authenticates and creates an organization-scoped integration connection.
   * Rejects unimplemented planned providers honestly with HTTP 501.
   */
  router.post(
    '/api/v1/integrations/connections',
    requireUserAuth,
    requireOrgMembership,
    requirePermission('integration.manage'),
    async (req: AuthenticatedUserRequest, res: Response) => {
      const parsed = ConnectIntegrationSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid integration connection payload',
          code: 'INVALID_PAYLOAD'
        });
      }

      try {
        const connection = await manager.connectIntegration(
          req.orgId!,
          {
            id: req.user!.id,
            name: req.user!.name || req.user!.email,
            email: req.user!.email
          },
          {
            provider: parsed.data.provider as IntegrationProviderId,
            displayName: parsed.data.displayName,
            authMethod: parsed.data.authMethod,
            accountId: parsed.data.accountId,
            accountName: parsed.data.accountName,
            connectedOrganization: parsed.data.connectedOrganization,
            scopes: parsed.data.scopes,
            credentials: parsed.data.credentials,
            collectorMode: parsed.data.collectorMode,
            collectorEndpoint: parsed.data.collectorEndpoint,
            linkedClusterId: parsed.data.linkedClusterId,
            environment: parsed.data.environment
          }
        );
        res.status(201).json({ connection });
      } catch (err: any) {
        handleIntegrationError(res, err);
      }
    }
  );

  /**
   * POST /api/v1/integrations/connections/:id/disconnect
   * Disconnects and revokes active credentials for an integration connection.
   */
  router.post(
    '/api/v1/integrations/connections/:id/disconnect',
    requireUserAuth,
    requireOrgMembership,
    requirePermission('integration.manage'),
    async (req: AuthenticatedUserRequest, res: Response) => {
      try {
        const connection = await manager.disconnectIntegration(
          req.orgId!,
          { id: req.user!.id, name: req.user!.name || req.user!.email, email: req.user!.email },
          req.params.id
        );
        res.json({ success: true, connection });
      } catch (err: any) {
        handleIntegrationError(res, err);
      }
    }
  );

  /**
   * POST /api/v1/integrations/connections/:id/reconnect
   * Validates and reconnects an existing integration connection.
   */
  router.post(
    '/api/v1/integrations/connections/:id/reconnect',
    requireUserAuth,
    requireOrgMembership,
    requirePermission('integration.manage'),
    async (req: AuthenticatedUserRequest, res: Response) => {
      const parsed = ReconnectSchema.safeParse(req.body || {});
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reconnect payload' });
      }
      try {
        const connection = await manager.reconnectIntegration(
          req.orgId!,
          { id: req.user!.id, name: req.user!.name || req.user!.email, email: req.user!.email },
          req.params.id,
          parsed.data.credentials
        );
        res.json({ success: true, connection });
      } catch (err: any) {
        handleIntegrationError(res, err);
      }
    }
  );

  /**
   * POST /api/v1/integrations/connections/:id/rotate-credentials
   * Rotates encrypted credentials for an active or disconnected integration connection.
   */
  router.post(
    '/api/v1/integrations/connections/:id/rotate-credentials',
    requireUserAuth,
    requireOrgMembership,
    requirePermission('integration.manage'),
    async (req: AuthenticatedUserRequest, res: Response) => {
      const parsed = RotateCredentialsSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid credential rotation payload'
        });
      }
      try {
        const result = await manager.rotateCredentials(
          req.orgId!,
          { id: req.user!.id, name: req.user!.name || req.user!.email, email: req.user!.email },
          req.params.id,
          parsed.data.credentials,
          parsed.data.scopes
        );
        res.json({ success: true, ...result });
      } catch (err: any) {
        handleIntegrationError(res, err);
      }
    }
  );

  /**
   * DELETE /api/v1/integrations/connections/:id
   * Deletes an integration connection, revokes credentials, and cleans discovered resources.
   */
  router.delete(
    '/api/v1/integrations/connections/:id',
    requireUserAuth,
    requireOrgMembership,
    requirePermission('integration.manage'),
    async (req: AuthenticatedUserRequest, res: Response) => {
      try {
        const deleted = await manager.deleteConnection(
          req.orgId!,
          { id: req.user!.id, name: req.user!.name || req.user!.email, email: req.user!.email },
          req.params.id
        );
        if (!deleted) {
          return res.status(404).json({ error: 'Integration connection not found' });
        }
        res.json({ success: true, message: 'Integration connection removed and credentials revoked' });
      } catch (err: any) {
        handleIntegrationError(res, err);
      }
    }
  );

  return router;
}

export const integrationRouter = createIntegrationRouter();
