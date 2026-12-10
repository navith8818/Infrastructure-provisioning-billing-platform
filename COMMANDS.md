# Server Salad — Infrastructure & Operations Runbook

A complete command reference for local development, Docker containers, database resets, seeding, Prisma workflows, and Git version control.

---

## 1. Port & Service Directory

| Service | Container Name | URL / Port | Credentials / Purpose |
| :--- | :--- | :--- | :--- |
| **API Backend** (NestJS) | `salad_api` | [http://localhost:4000](http://localhost:4000) | REST API & Core Services |
| **Admin Portal** (Next.js) | `salad_admin_portal` | [http://localhost:3001](http://localhost:3001) | Infrastructure & Staff Operations |
| **Customer Portal** (Next.js)| `salad_customer_portal` | [http://localhost:3000](http://localhost:3000) | Customer Self-Service Dashboard |
| **Marketing Website** (Next.js)| `salad_website` | [http://localhost:3002](http://localhost:3002) | Public Storefront & Pricing |
| **Prisma Studio** | `salad_api` | [http://localhost:5555](http://localhost:5555) | Web Database GUI Browser |
| **PostgreSQL 16** | `salad_postgres` | `localhost:5432` | User: `salad_admin` \| Pass: `salad_secret_password` \| DB: `serversalad_db` |
| **Redis 7** | `salad_redis` | `localhost:6379` | Cache, Throttling & Session Store |

### Default Staff & Demo Credentials
- **Super Administrator**: `admin@serversalad.com` / `Admin@ServerSalad2026!`
- **Demo Customer**: `alex.j@gmail.com` / `CustomerPass123!`

---

## 2. Docker Container Operations

### Starting and Stopping Services
```bash
# Start all containers in the background
docker compose up -d

# Start only the core infrastructure services (Database & Cache)
docker compose up -d postgres redis

# Stop all containers (keeps database volumes intact)
docker compose down

# Stop and wipe all volumes (irreversible data loss)
docker compose down -v
```

### Container Status & Health
```bash
# View all running project containers
docker compose ps

# View Docker status and port mappings
docker ps
```

### Viewing Real-Time Logs
```bash
# Follow logs for all services
docker compose logs -f

# Follow logs for a specific service
docker logs -f salad_api
docker logs -f salad_admin_portal
docker logs -f salad_postgres
```

### Restarting Services
```bash
# Restart the NestJS API (useful after schema/watcher updates)
docker restart salad_api

# Restart the Admin Portal
docker restart salad_admin_portal

# Restart PostgreSQL database
docker restart salad_postgres
```

### Shell Access Inside Containers
```bash
# Open interactive shell in API container
docker exec -it salad_api sh

# Open interactive PostgreSQL shell (psql)
docker exec -it salad_postgres psql -U salad_admin -d serversalad_db

# Open interactive Redis CLI
docker exec -it salad_redis redis-cli
```

---

## 3. Database Management & Prisma

### Schema Validation & Client Generation
```bash
# Validate Prisma schema for syntax errors
docker exec salad_api pnpm exec prisma validate

# Regenerate Prisma Client types after editing schema.prisma
docker exec salad_api pnpm exec prisma generate
```

### Database Inspection (Prisma Studio)
```bash
# Launch Prisma Studio on port 5555
docker exec -it salad_api pnpm exec prisma studio --port 5555
# Open in browser: http://localhost:5555
```

---

## 4. Database Reset & Seeding Scenarios

### Scenario A: Full Schema Reset & Clean Production Baseline (Recommended)
Drops all tables, pushes the latest `schema.prisma` rules, and seeds the **Admin user** and **Products**:
```bash
docker exec salad_api pnpm exec prisma db push --force-reset
```

### Scenario B: Seed Strictly ONLY the Super Admin (Zero Demo Data)
Wipes all existing records and creates exclusively the `admin@serversalad.com` account:

```bash
# Step 1: Truncate all tables
cmd /c "echo TRUNCATE TABLE \"HostingServerMetric\", \"HostingServerSyncLog\", \"HostingServerCredential\", \"HostingService\", \"HostingServer\", \"PaymentTransaction\", \"PaymentMethod\", \"Invoice\", \"Order\", \"SupportTicket\", \"ProvisioningJob\", \"HostingProduct\", \"HostingPlan\", \"User\" CASCADE; | docker exec -i salad_postgres psql -U salad_admin -d serversalad_db"

# Step 2: Seed only the Super Admin account
docker exec salad_api node -e "import('./dist/src/prisma/prisma.service.js').then(async p => { import('bcryptjs').then(async b => { const prisma = new p.PrismaService(); await prisma['$connect'](); const hash = await b.default.hash('Admin@ServerSalad2026!', 10); await prisma.user.upsert({where:{email:'admin@serversalad.com'}, update:{password:hash, role:'ADMIN'}, create:{email:'admin@serversalad.com', password:hash, firstName:'System', lastName:'Administrator', role:'ADMIN'}}); console.log('✅ Admin seeded: admin@serversalad.com'); await prisma['$disconnect'](); }); });"
```

### Scenario C: Seed Storefront Products (Shared Web + Cloud VPS)
Adds the public catalog items for the storefront website:
```bash
docker exec salad_api pnpm exec tsx prisma/seed.ts
```

### Scenario D: Seed Full Dashboard Operational Demo Data
Fills the database with 5 servers, 4 plans, 6 active services, 30-day orders, invoices, and jobs for rich charts:
```bash
docker exec salad_api pnpm exec tsx prisma/seed-dashboard.ts
```

---

## 5. Direct PostgreSQL Queries (via CLI)

### Check All Table Counts
```bash
cmd /c "echo SELECT 'Users' as tbl, count(*) from \"User\" UNION ALL SELECT 'HostingServers', count(*) from \"HostingServer\" UNION ALL SELECT 'HostingPlans', count(*) from \"HostingPlan\" UNION ALL SELECT 'HostingServices', count(*) from \"HostingService\" UNION ALL SELECT 'Orders', count(*) from \"Order\" UNION ALL SELECT 'Invoices', count(*) from \"Invoice\" UNION ALL SELECT 'Tickets', count(*) from \"SupportTicket\" UNION ALL SELECT 'Jobs', count(*) from \"ProvisioningJob\"; | docker exec -i salad_postgres psql -U salad_admin -d serversalad_db"
```

### Check Server Statuses in Database
```bash
cmd /c "echo SELECT id, name, hostname, status, \"allocationEnabled\" FROM \"HostingServer\"; | docker exec -i salad_postgres psql -U salad_admin -d serversalad_db"
```

### Check Storefront Catalog Products
```bash
cmd /c "echo SELECT id, slug, name, type, \"priceMonthlyLkr\", \"isPopular\" FROM \"HostingProduct\"; | docker exec -i salad_postgres psql -U salad_admin -d serversalad_db"
```

---

## 6. Local Development (Running on Host without Docker)

```bash
# Install all dependencies across the monorepo
pnpm install

# Build all applications and packages
pnpm run build

# Start individual applications in dev mode:
pnpm --filter @serversalad/api dev             # Runs API on http://localhost:4000
pnpm --filter @serversalad/admin-portal dev    # Runs Admin Portal on http://localhost:3001
pnpm --filter @serversalad/customer-portal dev # Runs Customer Portal on http://localhost:3000
pnpm --filter @serversalad/website dev         # Runs Website on http://localhost:3002

# Run code linters across the repo
pnpm run lint

# Run unit tests across the repo
pnpm test
```

---

## 7. Git Workflow & Version Control

### Inspecting Changes
```bash
# Check modified files and branch state
git status

# View detailed line-by-line diff of pending changes
git diff

# View commit history
git log --oneline -n 10
```

### Staging and Committing Changes
```bash
# Stage specific files
git add apps/api/src/admin/admin.service.ts
git add apps/admin-portal/src/components/charts/ClusterCapacityChart.tsx

# Or stage all modified and added files
git add .

# Commit with a clear, descriptive message
git commit -m "feat(admin): sync hosting server capacity with database enum"
```

### Branch Management
```bash
# Create and switch to a new feature branch
git checkout -b feature/vps-catalog-integration

# Switch between existing branches
git checkout main

# Pull latest changes from remote
git pull origin main

# Push changes to remote
git push origin feature/vps-catalog-integration
```

### Stashing Work in Progress
```bash
# Save uncommitted changes temporarily
git stash save "WIP on cluster capacity animation"

# Restore saved stashed changes
git stash pop

# Discard all unstaged local file changes
git restore .
```