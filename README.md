# SkyOps — Cloud Kubernetes Incident Management & FinOps Platform

SkyOps is a cloud-native SaaS platform for Kubernetes incident management, observability, security posture, cost intelligence, and automated remediation. It runs exclusively on **Google Cloud** (Cloud Run, Cloud Firestore, Firebase Authentication, and Cloud Storage) with **Razorpay** subscription billing.

---

## Key Features

- **Multi-Cluster Kubernetes Observability**: Monitor EKS, GKE, AKS, and on-premises clusters from a single Cloud Run control plane using the lightweight SkyOps Go agent.
- **Incident Detection & Auto-Healing**: Real-time detection of `CrashLoopBackOff`, `OOMKilled`, `NodeNotReady`, and deployment failures with RBAC-gated, human-in-the-loop remediation workflows.
- **Cost Intelligence & FinOps**: Disambiguate actual cloud billing exports from estimated workload allocations and identify optimization opportunities.
- **Security Posture & Topology**: Continuous workload security checks and service dependency graphs across clusters and namespaces.
- **Configurable AI with Privacy Controls**: Supports Google Gemini, OpenAI-compatible APIs, or deterministic heuristic mode with automated secret and PII redaction.
- **Cloud-Native Persistence & Auth**: Multi-tenant isolation backed by Cloud Firestore, Firebase Authentication, and Google Cloud Storage.
- **SaaS Billing & Quotas**: Plan tiers, usage quotas, and GST-compliant invoices powered by Razorpay.

---

## Architecture Overview

```
       +-------------------------------------------------------------+
       |                 Google Cloud Control Plane                  |
       |                                                             |
       |  +-----------------------+     +-------------------------+  |
       |  | SkyOps Control Plane  |<--->|    Cloud Firestore &    |  |
       |  | (Cloud Run + React)   |     |  Google Cloud Storage   |  |
       |  +-----------^-----------+     +-------------------------+  |
       |              |                                              |
       |     Firebase Auth  •  Razorpay Billing  •  Gemini AI        |
       +--------------|----------------------------------------------+
                      | HTTPS (TLS)
       +--------------+--------------+
       |                             |
+------v------------------+   +------v------------------+
| Kubernetes Cluster A    |   | Kubernetes Cluster B    |
| (EKS / GKE / On-Prem)   |   | (AKS / K3s / Hybrid)    |
|                         |   |                         |
| +---------------------+ |   | +---------------------+ |
| |  SkyOps Go Agent    | |   | |  SkyOps Go Agent    | |
| |  (Deploy via Helm)  | |   | |  (Deploy via Helm)  | |
| +---------------------+ |   | +---------------------+ |
+-------------------------+   +-------------------------+
```

---

## Quick Start

### 1. Sign In & Create a Workspace
Open the SkyOps Cloud SaaS app, sign in with **Google** or **Email/Password** (Firebase Auth), and create your organization workspace.

### 2. Register a Cluster
Navigate to **Clusters** → **+ Connect Cluster**, enter a cluster name, description, and environment (`Production`, `Staging`, or `Development`).

### 3. Install the SkyOps Agent via Helm
Run the generated Helm command against your Kubernetes cluster:

```bash
helm repo add skyops https://charts.skyops.io
helm repo update
helm install skyops-agent skyops/skyops-agent \
  --namespace skyops \
  --create-namespace \
  --set serverUrl="https://YOUR_CLOUD_RUN_URL" \
  --set clusterId="YOUR_CLUSTER_ID" \
  --set agentToken="YOUR_AGENT_TOKEN"
```

---

## Local Development

```bash
npm install
cp .env.example .env   # Fill in Firebase, GCS, Gemini, and Razorpay keys
npm run dev            # Starts Express + Vite on http://localhost:3000
npm run build          # Builds frontend and server bundle (dist/server.cjs)
npm test               # Runs the TypeScript test suite
```

## Cloud Deployment

Infrastructure and Cloud Run deployment configurations live in:
- `deploy/cloudrun/` — Cloud Run service manifests
- `deploy/terraform/` — Google Cloud Terraform provisioning
- `agent/deploy/helm/` — Customer Kubernetes agent Helm chart

---

## Documentation Index

- [Quick Start Guide](QUICK_START.md): Connect your first cluster in minutes.
- [Architecture Overview](ARCHITECTURE.md): Control plane, agent protocol, and multi-tenancy.
- [Cluster Onboarding Guide](CLUSTER_ONBOARDING.md): Installing and verifying the Go agent.
- [Authentication Guide](AUTHENTICATION_GUIDE.md): Firebase Auth and RBAC roles.
- [AI Configuration Guide](AI_CONFIGURATION.md): Gemini, OpenAI, and privacy controls.
- [Security](SECURITY.md): Security controls and tenant isolation.
- [Troubleshooting Guide](TROUBLESHOOTING.md): Common diagnostics and FAQs.
- [Release Notes](RELEASE_NOTES.md): Platform changelog.
