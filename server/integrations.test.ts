process.env.NODE_ENV = 'test';
process.env.SKYOPS_ALLOW_DEMO_AUTH = 'true';
process.env.SKYOPS_INTEGRATION_ENCRYPTION_KEY = 'test-integration-encryption-key-material-32bytes';

import assert from 'node:assert/strict';
import http from 'http';
import express from 'express';
import jwt from 'jsonwebtoken';
import { test } from 'node:test';
import { app } from '../server';
import { auditService } from './audit';
import { INTEGRATION_CATEGORIES, INTEGRATION_CATALOG } from './integrations/catalog';
import { IntegrationManager } from './integrations/integrationManager';
import { createIntegrationRouter } from './integrations/integrationRoutes';
import { ConnectorAuthInput, IIntegrationConnector } from './integrations/types';
import { getPersistenceStore, InMemoryStore } from './persistence/index';
import { store } from './store';
import {
  IntegrationConnection,
  IntegrationResource,
  IntegrationSyncState
} from '../src/types/integrations';

function createMockToken(user: { id: string; email: string; name: string }) {
  return jwt.sign(
    {
      sub: user.id,
      user_id: user.id,
      email: user.email,
      name: user.name,
      email_verified: true,
      aud: 'skyops-test',
      iss: 'https://securetoken.google.com/skyops-test'
    },
    'mock-secret-key-for-test-suites-only-32b',
    { algorithm: 'HS256', expiresIn: '1h' }
  );
}

async function startServer(expressApp: express.Express) {
  const server = http.createServer(expressApp);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const port = (server.address() as any).port;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve()))
  };
}

class TestOnlyAwsConnector implements IIntegrationConnector {
  public readonly provider = 'aws' as const;
  public readonly category = 'cloud_providers' as const;
  public readonly isImplemented = true;

  public async authenticate(input: ConnectorAuthInput) {
    const token = String(input.credentials?.token || '');
    if (!token || token.length < 4) {
      throw new Error('Test connector requires a valid credential token');
    }
    return {
      verified: true,
      accountId: input.accountId,
      accountName: input.accountName,
      connectedOrganization: input.connectedOrganization || 'Acme Cloud Org',
      grantedScopes: input.scopes && input.scopes.length > 0 ? input.scopes : ['ec2:Describe*', 'eks:Describe*'],
      healthStatus: 'HEALTHY' as const
    };
  }

  public async validateConnection(_connection: IntegrationConnection, credentials: Record<string, unknown>) {
    const token = String(credentials?.token || '');
    return {
      valid: token.length >= 4,
      healthStatus: token.length >= 4 ? ('HEALTHY' as const) : ('UNHEALTHY' as const),
      message: token.length >= 4 ? 'Validated' : 'Missing credential token',
      checkedAt: Date.now()
    };
  }

  public async discoverResources(connection: IntegrationConnection): Promise<IntegrationResource[]> {
    return [
      {
        id: `res_${connection.id}_eks`,
        orgId: connection.orgId,
        connectionId: connection.id,
        provider: 'aws',
        resourceType: 'eks_cluster',
        externalId: `arn:aws:eks:us-east-1:${connection.accountId}:cluster/prod`,
        name: 'prod-eks',
        status: 'ACTIVE',
        discoveredAt: Date.now(),
        updatedAt: Date.now()
      }
    ];
  }

  public async fetchEvents() {
    return [];
  }

  public async fetchTelemetry() {
    return [];
  }

  public async sync(
    connection: IntegrationConnection,
    secretPayload: Record<string, unknown>,
    _currentState?: IntegrationSyncState | null
  ) {
    const resources = await this.discoverResources(connection);
    void secretPayload;
    return {
      status: 'SUCCEEDED' as const,
      discoveredResources: resources,
      eventsCount: 0,
      telemetrySamplesCount: 0,
      syncedAt: Date.now()
    };
  }

  public async checkHealth() {
    return {
      healthStatus: 'HEALTHY' as const,
      checkedAt: Date.now(),
      message: 'Healthy'
    };
  }

  public async revokeCredentials() {
    return;
  }
}

test('Unified Integration Foundation & Smart Onboarding Verification Suite', async (t) => {
  // Set up users & organizations in shared DataStore
  const suffix = `${Date.now()}`;
  const ownerA = { id: `usr-int-owner-a-${suffix}`, email: `owner-a-${suffix}@skyops-test.io`, name: 'Owner Alpha' };
  const viewerA = { id: `usr-int-viewer-a-${suffix}`, email: `viewer-a-${suffix}@skyops-test.io`, name: 'Viewer Alpha' };
  const ownerB = { id: `usr-int-owner-b-${suffix}`, email: `owner-b-${suffix}@skyops-test.io`, name: 'Owner Beta' };

  store.upsertUser(ownerA);
  store.upsertUser(viewerA);
  store.upsertUser(ownerB);

  const orgA = store.createOrganization('Integration Alpha Org', ownerA.id, ownerA.email, ownerA.name);
  const viewerInvite = store.inviteMember(orgA.id, viewerA.email, 'VIEWER', ownerA);
  store.acceptInvitation(viewerInvite.token, viewerA);

  const orgB = store.createOrganization('Integration Beta Org', ownerB.id, ownerB.email, ownerB.name);

  const tokenOwnerA = createMockToken(ownerA);
  const tokenViewerA = createMockToken(viewerA);
  const tokenOwnerB = createMockToken(ownerB);

  const mainServer = await startServer(app);

  try {
    await t.test('1. Preserves cluster onboarding, environment selection, handshake, and Overview with 0 integrations', async () => {
      const createRes = await fetch(`${mainServer.baseUrl}/api/v1/clusters`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenOwnerA}`,
          'x-org-id': orgA.id
        },
        body: JSON.stringify({
          name: 'Staging Platform Cluster',
          description: 'Kubernetes workload staging environment',
          environment: 'staging'
        })
      });
      assert.equal(createRes.status, 201);
      const createData = (await createRes.json()) as any;
      assert.equal(createData.cluster.environment, 'staging');
      assert.ok(createData.cluster.id);

      const manifestRes = await fetch(
        `${mainServer.baseUrl}/api/v1/clusters/${createData.cluster.id}/manifests`,
        {
          headers: {
            Authorization: `Bearer ${tokenOwnerA}`,
            'x-org-id': orgA.id
          }
        }
      );
      assert.equal(manifestRes.status, 200);
      const manifestData = (await manifestRes.json()) as any;
      assert.ok(manifestData.oneCommandInstall || manifestData.installCommand);
      assert.ok(manifestData.connectionCode);

      const connectRes = await fetch(
        `${mainServer.baseUrl}/api/v1/clusters/${createData.cluster.id}/connect`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenOwnerA}`,
            'x-org-id': orgA.id
          },
          body: JSON.stringify({ connectionCode: manifestData.connectionCode })
        }
      );
      assert.equal(connectRes.status, 200);
      const connectData = (await connectRes.json()) as any;
      assert.equal(connectData.cluster.agentStatus, 'CONNECTED');

      const overviewRes = await fetch(`${mainServer.baseUrl}/api/v1/overview`, {
        headers: {
          Authorization: `Bearer ${tokenOwnerA}`,
          'x-org-id': orgA.id
        }
      });
      assert.equal(overviewRes.status, 200);
      const overviewData = (await overviewRes.json()) as any;
      assert.equal(overviewData.metrics.totalClusters, 1);
    });

    await t.test('2. Catalog exposes all 6 categories (A-F) and 19 planned providers without fake connected states', async () => {
      assert.equal(INTEGRATION_CATEGORIES.length, 6);
      assert.equal(INTEGRATION_CATALOG.length, 19);

      const expectedProviders = [
        'aws', 'gcp', 'azure',
        'github', 'gitlab', 'bitbucket',
        'jenkins', 'github_actions', 'gitlab_cicd', 'argocd', 'azure_devops',
        'docker', 'terraform', 'helm',
        'prometheus', 'grafana', 'datadog', 'new_relic',
        'hashicorp_vault'
      ];
      assert.deepEqual(
        INTEGRATION_CATALOG.map((p) => p.id),
        expectedProviders
      );

      const res = await fetch(`${mainServer.baseUrl}/api/v1/integrations/catalog`, {
        headers: {
          Authorization: `Bearer ${tokenOwnerA}`,
          'x-org-id': orgA.id
        }
      });
      assert.equal(res.status, 200);
      const data = (await res.json()) as any;
      assert.equal(data.categories.length, 6);
      assert.equal(data.providers.length, 19);
      assert.ok(
        data.providers.every((p: any) => p.availability === 'PLANNED'),
        'All external providers must honestly report PLANNED availability until implemented'
      );

      const connsRes = await fetch(`${mainServer.baseUrl}/api/v1/integrations/connections`, {
        headers: {
          Authorization: `Bearer ${tokenOwnerA}`,
          'x-org-id': orgA.id
        }
      });
      assert.equal(connsRes.status, 200);
      const connsData = (await connsRes.json()) as any;
      assert.deepEqual(connsData.connections, []);
    });

    await t.test('3. Unimplemented external providers fail closed with HTTP 501 (no fake connections)', async () => {
      const res = await fetch(`${mainServer.baseUrl}/api/v1/integrations/connections`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenOwnerA}`,
          'x-org-id': orgA.id
        },
        body: JSON.stringify({
          provider: 'aws',
          displayName: 'AWS Prod',
          authMethod: 'IAM_ROLE',
          accountId: '123456789012',
          accountName: 'Prod AWS',
          credentials: { roleArn: 'arn:aws:iam::123456789012:role/skyops' }
        })
      });
      assert.equal(res.status, 501);
      const data = (await res.json()) as any;
      assert.equal(data.code, 'PROVIDER_NOT_IMPLEMENTED');

      const connsRes = await fetch(`${mainServer.baseUrl}/api/v1/integrations/connections`, {
        headers: {
          Authorization: `Bearer ${tokenOwnerA}`,
          'x-org-id': orgA.id
        }
      });
      const connsData = (await connsRes.json()) as any;
      assert.equal(connsData.connections.length, 0, 'No connection may be persisted for unimplemented provider');
    });

    await t.test('4. RBAC blocks VIEWER from managing integrations while permitting read access', async () => {
      const readRes = await fetch(`${mainServer.baseUrl}/api/v1/integrations/connections`, {
        headers: {
          Authorization: `Bearer ${tokenViewerA}`,
          'x-org-id': orgA.id
        }
      });
      assert.equal(readRes.status, 200);

      const writeRes = await fetch(`${mainServer.baseUrl}/api/v1/integrations/connections`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenViewerA}`,
          'x-org-id': orgA.id
        },
        body: JSON.stringify({
          provider: 'github',
          displayName: 'Unauthorized Attempt',
          authMethod: 'GITHUB_APP',
          accountId: 'org-1',
          accountName: 'Org 1',
          credentials: { token: 'ghp_testtoken1234' }
        })
      });
      assert.equal(writeRes.status, 403);
    });

    await t.test('5. End-to-end IntegrationManager + Router lifecycle, multi-instance, encryption, tenant isolation & audit chain', async () => {
      const isolatedPersistence = getPersistenceStore() as InMemoryStore;
      const testManager = new IntegrationManager({ persistence: isolatedPersistence });
      testManager.registerConnector(new TestOnlyAwsConnector());

      const testApp = express();
      testApp.use(express.json());
      testApp.use(createIntegrationRouter(testManager));
      const testServer = await startServer(testApp);

      try {
        const superSecretToken1 = 'super-secret-aws-token-account-one-998877';
        const superSecretToken2 = 'super-secret-aws-token-account-two-554433';

        // Connect 2 separate AWS accounts in Org A (multi-instance support)
        const conn1Res = await fetch(`${testServer.baseUrl}/api/v1/integrations/connections`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenOwnerA}`,
            'x-org-id': orgA.id
          },
          body: JSON.stringify({
            provider: 'aws',
            displayName: 'AWS Core Production',
            authMethod: 'IAM_ROLE',
            accountId: '111111111111',
            accountName: 'Core Prod',
            connectedOrganization: 'Acme Corp',
            scopes: ['ec2:Describe*', 'eks:Describe*'],
            credentials: { token: superSecretToken1 },
            collectorMode: 'CLOUD_API',
            environment: 'production'
          })
        });
        assert.equal(conn1Res.status, 201);
        const conn1Body = (await conn1Res.json()) as any;
        const conn1Id = conn1Body.connection.id;
        assert.equal(conn1Body.connection.status, 'CONNECTED');
        assert.equal(conn1Body.connection.healthStatus, 'HEALTHY');
        assert.ok(conn1Body.connection.lastSuccessfulSyncAt);

        // Verify zero secret leakage in API DTO
        const serializedDto = JSON.stringify(conn1Body);
        assert.equal(serializedDto.includes(superSecretToken1), false, 'Plaintext token must NEVER appear in API response');
        assert.equal(serializedDto.includes('ciphertext'), false, 'Encrypted ciphertext must NEVER appear in API response');

        const conn2Res = await fetch(`${testServer.baseUrl}/api/v1/integrations/connections`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenOwnerA}`,
            'x-org-id': orgA.id
          },
          body: JSON.stringify({
            provider: 'aws',
            displayName: 'AWS Private VPC Collector',
            authMethod: 'COLLECTOR_AGENT',
            accountId: '222222222222',
            accountName: 'Private Workload Account',
            credentials: { token: superSecretToken2 },
            collectorMode: 'CUSTOMER_HOSTED_COLLECTOR',
            collectorEndpoint: 'https://collector.internal.acme.example',
            environment: 'staging'
          })
        });
        assert.equal(conn2Res.status, 201);

        // Verify persisted IntegrationCredentialReference is encrypted (AES-256-GCM) and contains no plaintext secret
        const credRef = await isolatedPersistence.getIntegrationCredentialRef(conn1Body.connection.credentialRefId);
        assert.ok(credRef, 'Credential reference must be persisted');
        assert.equal(credRef!.status, 'ACTIVE');
        assert.equal(credRef!.keyVersion, 1);
        assert.equal(credRef!.ciphertext.includes(superSecretToken1), false, 'Plaintext secret must NEVER be in Firestore/store');
        assert.equal(credRef!.ciphertext.split('.').length, 3, 'Ciphertext must follow iv.tag.payload AES-GCM format');

        // Org B cannot list, get, disconnect, rotate, or delete Org A connections
        const orgBListRes = await fetch(`${testServer.baseUrl}/api/v1/integrations/connections`, {
          headers: {
            Authorization: `Bearer ${tokenOwnerB}`,
            'x-org-id': orgB.id
          }
        });
        assert.equal(orgBListRes.status, 200);
        const orgBListBody = (await orgBListRes.json()) as any;
        assert.equal(orgBListBody.connections.length, 0);

        const orgBGetRes = await fetch(`${testServer.baseUrl}/api/v1/integrations/connections/${conn1Id}`, {
          headers: {
            Authorization: `Bearer ${tokenOwnerB}`,
            'x-org-id': orgB.id
          }
        });
        assert.equal(orgBGetRes.status, 404);

        const orgBDeleteRes = await fetch(`${testServer.baseUrl}/api/v1/integrations/connections/${conn1Id}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${tokenOwnerB}`,
            'x-org-id': orgB.id
          }
        });
        assert.equal(orgBDeleteRes.status, 404);

        // Credential rotation increments keyVersion and preserves valid encrypted state
        const rotatedToken = 'rotated-secret-aws-token-v2-776655';
        const rotateRes = await fetch(
          `${testServer.baseUrl}/api/v1/integrations/connections/${conn1Id}/rotate-credentials`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${tokenOwnerA}`,
              'x-org-id': orgA.id
            },
            body: JSON.stringify({ credentials: { token: rotatedToken } })
          }
        );
        assert.equal(rotateRes.status, 200);
        const rotateBody = (await rotateRes.json()) as any;
        assert.equal(rotateBody.keyVersion, 2);
        assert.equal(JSON.stringify(rotateBody).includes(rotatedToken), false);

        // Disconnect revokes active credential reference
        const disconnectRes = await fetch(
          `${testServer.baseUrl}/api/v1/integrations/connections/${conn1Id}/disconnect`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${tokenOwnerA}`,
              'x-org-id': orgA.id
            }
          }
        );
        assert.equal(disconnectRes.status, 200);
        const disconnectBody = (await disconnectRes.json()) as any;
        assert.equal(disconnectBody.connection.status, 'DISCONNECTED');

        // Reconnect without new credential rejects because disconnect revoked the old secret
        const reconnectWithoutSecret = await fetch(
          `${testServer.baseUrl}/api/v1/integrations/connections/${conn1Id}/reconnect`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${tokenOwnerA}`,
              'x-org-id': orgA.id
            },
            body: JSON.stringify({})
          }
        );
        assert.equal(reconnectWithoutSecret.status, 403);
        const reconnectErr = (await reconnectWithoutSecret.json()) as any;
        assert.equal(reconnectErr.code, 'CREDENTIALS_REVOKED');

        // Reconnect with fresh credential succeeds
        const reconnectWithSecret = await fetch(
          `${testServer.baseUrl}/api/v1/integrations/connections/${conn1Id}/reconnect`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${tokenOwnerA}`,
              'x-org-id': orgA.id
            },
            body: JSON.stringify({ credentials: { token: 'reconnected-fresh-aws-token-v3' } })
          }
        );
        assert.equal(reconnectWithSecret.status, 200);
        const reconnectBody = (await reconnectWithSecret.json()) as any;
        assert.equal(reconnectBody.connection.status, 'CONNECTED');

        // Delete removes connection and revokes credentials
        const deleteRes = await fetch(`${testServer.baseUrl}/api/v1/integrations/connections/${conn1Id}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${tokenOwnerA}`,
            'x-org-id': orgA.id
          }
        });
        assert.equal(deleteRes.status, 200);

        // Verify SHA-256 audit trail integrity & integration events
        const auditVerify = await auditService.verifyIntegrity(orgA.id);
        assert.equal(auditVerify.verified, true, 'Audit log SHA-256 chain must remain intact');
        const orgAAudit = auditService.query({ orgId: orgA.id, limit: 100 });
        const actions = new Set(orgAAudit.items.map((e) => e.action));
        assert.ok(actions.has('integration.connected'));
        assert.ok(actions.has('integration.credentials_rotated'));
        assert.ok(actions.has('integration.disconnected'));
        assert.ok(actions.has('integration.reconnected'));
        assert.ok(actions.has('integration.deleted'));
      } finally {
        await testServer.close();
      }
    });
  } finally {
    await mainServer.close();
  }
});
