# Deployment Guide

## Local Development

### Prerequisites
- Node.js 18+
- Docker & Docker Compose
- Git

### Setup

1. Clone the repository
```bash
git clone https://github.com/org/erp.git
cd erp
```

2. Install dependencies
```bash
npm install
```

3. Configure environment
```bash
cp .env.example .env.local
# Edit .env.local with local configuration
```

4. Start infrastructure
```bash
npm run docker:up
```

5. Run services in development mode
```bash
npm run dev
```

6. Access applications
- Web UI: http://localhost:3000
- API Gateway: http://localhost:3001
- Kibana (logs): http://localhost:5601
- Grafana (metrics): http://localhost:3001
- Kafdrop (Kafka): http://localhost:9000

## Staging Deployment

### Prerequisites
- Kubernetes cluster (EKS/GKE)
- kubectl configured
- Docker registry access

### Deployment Steps

1. Build and push Docker images
```bash
docker build -f infra/docker/Dockerfile.api-gateway -t registry/erp-api-gateway:v1.0.0 .
docker push registry/erp-api-gateway:v1.0.0
```

2. Update image tags in Kubernetes manifests
```bash
sed -i 's|image: erp-api-gateway:latest|image: registry/erp-api-gateway:v1.0.0|g' infra/kubernetes/*.yaml
```

3. Apply Kubernetes manifests
```bash
kubectl apply -f infra/kubernetes/ -n erp
```

4. Verify deployment
```bash
kubectl rollout status deployment -l app -n erp
kubectl get pods -n erp
```

## Production Deployment

### Infrastructure Setup

#### Cloud Provider (AWS, GCP, Azure)

1. **Database**
   - Managed PostgreSQL (RDS/CloudSQL)
   - Multi-AZ replica
   - Backup retention: 30 days
   - Read replicas for reporting

2. **Cache**
   - Managed Redis (ElastiCache/Memorystore)
   - Cluster mode enabled
   - Multi-AZ

3. **Message Queue**
   - Managed Kafka (MSK/Confluent)
   - 3+ brokers, multi-AZ
   - Retention: 7 days

4. **Storage**
   - S3/GCS for file storage
   - Enable versioning
   - Configure lifecycle policies
   - CloudFront CDN

5. **Networking**
   - VPC with private subnets
   - NAT Gateway for outbound traffic
   - Network Load Balancer
   - WAF (Web Application Firewall)

### Kubernetes Setup

1. **Cluster Configuration**
```bash
# Create EKS cluster
eksctl create cluster \
  --name erp-prod \
  --version 1.27 \
  --region us-east-1 \
  --nodegroup-name prod-nodes \
  --nodes 3 \
  --managed \
  --node-type t3.large
```

2. **Install add-ons**
```bash
# Metrics server (for HPA)
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml

# Cluster autoscaler
helm repo add autoscaler https://kubernetes.github.io/autoscaler
helm install autoscaler autoscaler/cluster-autoscaler \
  --namespace kube-system \
  --set autoDiscovery.clusterName=erp-prod
```

3. **Install service mesh (optional)**
```bash
# Istio for advanced traffic management
helm repo add istio https://istio-release.storage.googleapis.com/charts
helm install istio-base istio/base -n istio-system --create-namespace
helm install istiod istio/istiod -n istio-system
```

### Application Deployment

1. **Create namespace and secrets**
```bash
kubectl create namespace erp
kubectl create secret generic erp-secrets \
  --from-literal=DATABASE_URL=... \
  --from-literal=JWT_SECRET=... \
  -n erp
```

2. **Apply manifests**
```bash
kubectl apply -f infra/kubernetes/ -n erp
```

3. **Verify deployment**
```bash
kubectl get pods -n erp
kubectl get svc -n erp
kubectl logs -f deployment/api-gateway -n erp
```

4. **Setup SSL/TLS**
```bash
kubectl apply -f - <<EOF
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: erp-tls
  namespace: erp
spec:
  secretName: erp-tls-secret
  issuerRef:
    name: letsencrypt-prod
    kind: ClusterIssuer
  dnsNames:
  - api.erp.example.com
  - erp.example.com
EOF
```

## Monitoring & Observability

### Prometheus + Grafana

1. **Install Prometheus**
```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm install prometheus prometheus-community/kube-prometheus-stack -n monitoring --create-namespace
```

2. **Configure scrape targets**
Update `infra/prometheus.yml` with service endpoints

3. **Import Grafana dashboards**
- Kubernetes cluster monitoring
- Application metrics
- Business KPIs

### Logging with ELK Stack

1. **Deploy Elasticsearch**
```bash
helm repo add elastic https://helm.elastic.co
helm install elasticsearch elastic/elasticsearch -n logging --create-namespace
```

2. **Deploy Kibana**
```bash
helm install kibana elastic/kibana -n logging
```

3. **Configure log shipping**
Services send logs to Elasticsearch via Winston logger

### Distributed Tracing (OpenTelemetry)

```yaml
apiVersion: opentelemetry.io/v1alpha1
kind: OpenTelemetryCollector
metadata:
  name: otel-collector
  namespace: monitoring
spec:
  mode: daemonset
  config: |
    receivers:
      otlp:
        protocols:
          grpc:
            endpoint: 0.0.0.0:4317
    exporters:
      jaeger:
        endpoint: jaeger-collector:14250
    service:
      pipelines:
        traces:
          receivers: [otlp]
          exporters: [jaeger]
```

## Database Migrations

### Running Migrations

```bash
# Run pending migrations
npm run migrate

# Rollback last migration
npm run migrate:rollback

# Create new migration
npm run migrate:make create_users_table
```

### Backup Strategy

**Automated Backups:**
```bashtimeout=0

# Daily automated backups (managed by cloud provider)
# Retention: 30 days

# Manual backup
pg_dump -h $DB_HOST -U $DB_USER --format=custom $DB_NAME > backup_$(date +%Y%m%d).dump

# Restore from backup
pg_restore -h $DB_HOST -U $DB_USER -d $DB_NAME backup_20240115.dump
```

## Scaling

### Horizontal Scaling

Services auto-scale based on metrics:

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api-gateway-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: api-gateway
  minReplicas: 2
  maxReplicas: 20
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
```

### Database Scaling

```sql
-- Create read replica
SELECT pg_create_physical_replication_slot('read_replica_1');

-- Enable hot standby
ALTER SYSTEM SET hot_standby = on;
```

## Disaster Recovery

### RTO/RPO Goals
- **RTO (Recovery Time Objective)**: 4 hours
- **RPO (Recovery Point Objective)**: 1 hour

### Backup Plan

1. **Transaction Log Backups**
   - Every 15 minutes
   - Stored in S3
   - Retention: 7 days

2. **Full Database Backups**
   - Daily at 2 AM UTC
   - Stored in S3 + cross-region copy
   - Retention: 30 days

3. **Test Recovery**
   - Monthly DR drill
   - Restore to staging environment
   - Validate data integrity

### Failover Procedure

```bash
# 1. Detect failure
# Health check timeout from primary database

# 2. Promote read replica
# AWS: promote-read-replica

# 3. Update DNS
# Point connection strings to new primary

# 4. Restart services
kubectl rollout restart deployment -n erp

# 5. Verify
kubectl get pods -n erp
```

## Security Hardening

### Network Policies

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: erp-netpol
spec:
  podSelector:
    matchLabels:
      app: api-gateway
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          name: ingress
  egress:
  - to:
    - namespaceSelector: {}
```

### Pod Security

```yaml
apiVersion: policy/v1beta1
kind: PodSecurityPolicy
metadata:
  name: restricted
spec:
  privileged: false
  allowPrivilegeEscalation: false
  requiredDropCapabilities:
  - ALL
  runAsUser:
    rule: 'MustRunAsNonRoot'
  seLinux:
    rule: 'MustRunAs'
```

### Secrets Management

```bash
# Using external secrets operator
kubectl apply -f https://raw.githubusercontent.com/external-secrets/external-secrets/main/deploy/crds/secretstore.yaml

# Sync secrets from AWS Secrets Manager
apiVersion: external-secrets.io/v1beta1
kind: SecretStore
metadata:
  name: aws-secrets
spec:
  provider:
    aws:
      service: SecretsManager
      auth:
        jwt:
          serviceAccountRef:
            name: external-secrets-sa
```

## CI/CD Pipeline

See [.github/workflows/ci-cd.yml](../.github/workflows/ci-cd.yml) for automated deployment pipeline.

Key stages:
1. Lint & Test
2. Build
3. Docker Build & Push
4. Deploy to Staging (on develop branch)
5. Deploy to Production (on main branch)
6. Security Scanning
7. Notifications

## Rollback Procedure

```bash
# View rollout history
kubectl rollout history deployment/api-gateway -n erp

# Rollback to previous version
kubectl rollout undo deployment/api-gateway -n erp

# Rollback to specific revision
kubectl rollout undo deployment/api-gateway --to-revision=3 -n erp
```

## Post-Deployment Checklist

- [ ] Health checks passing
- [ ] Logs flowing to Kibana
- [ ] Metrics visible in Grafana
- [ ] Database migrations completed
- [ ] Smoke tests passing
- [ ] SSL certificates valid
- [ ] Backups configured
- [ ] Alerting rules configured
- [ ] Documentation updated
- [ ] Stakeholders notified
