# SkyOps Cloud SaaS — Quick Start

Connect your Kubernetes clusters to the SkyOps Google Cloud control plane in four steps.

---

## Prerequisites
- A SkyOps Cloud account (Google or Email/Password via Firebase Auth).
- `kubectl` and `helm` access to the target Kubernetes cluster (EKS, GKE, AKS, K3s, or on-premises).
- Outbound HTTPS access from the cluster to the SkyOps Cloud API URL.

---

## Step 1: Sign In & Create Your Workspace

1. Open your SkyOps Cloud URL.
2. Sign in with **Google** or **Work Email & Password**.
3. Create your organization workspace (or accept an existing team invitation).

---

## Step 2: Register Your Kubernetes Cluster

1. Go to **Clusters** → **+ Connect Cluster**.
2. Enter your cluster name (e.g., `prod-us-east`), description, and environment (`Production`, `Staging`, or `Development`).
3. Copy the generated **Cluster ID**, **Agent Token**, and Helm install command.

---

## Step 3: Install the SkyOps Agent via Helm

Run on a machine with `kubectl` access to your cluster:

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

## Step 4: Verify Live Telemetry & Manage Billing

Within 30 seconds, your cluster switches to **Healthy (Online)** in SkyOps:
- Inspect pods, deployments, nodes, logs, and service topology.
- Triage incidents (`CrashLoopBackOff`, `OOMKilled`, etc.) and approve auto-healing actions.
- Track FinOps cost allocations and security posture.
- Manage plans, usage quotas, and Razorpay invoices under **Settings** → **Billing & Usage**.
