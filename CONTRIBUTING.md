# Server Salad — Cloud Infrastructure Provisioning & Billing Platform

A modular, multi-tenant cloud hosting management platform (WHMCS alternative) designed to automate infrastructure provisioning, cPanel/WHM accounts, billing, customer management, and support operations.

---

## 1. System Architecture & Ports

The project is structured as a **Turborepo Monorepo** containing two Next.js frontends, a NestJS backend, and a containerized PostgreSQL database.

| Service | Framework / Tool | Local Port | Root Path | Local URL / Connection |
| :--- | :--- | :--- | :--- | :--- |
| **API Backend** | NestJS / TypeScript | `4000` | `apps/api` | `http://localhost:4000` |
| **Customer Portal** | Next.js (App Router) | `3000` | `apps/customer-portal` | `http://localhost:3000` |
| **Admin Portal** | Next.js (App Router) | `3001` | `apps/admin-portal` | `http://localhost:3001` |
| **PostgreSQL** | Docker (PostgreSQL 16) | `5432` | Root `docker-compose.yml` | `localhost:5432/serversalad_db` |
| **Prisma Studio** | Database GUI | `5555` | Executed from `apps/api` | `http://localhost:5555` |

---

## 2. Prerequisites

Ensure the following tools are installed on your machine before setup:
1. **Node.js**: `v22.16.0` or higher (`node -v`)
2. **pnpm**: `v11.x` (`npm install -g pnpm`)
3. **Docker Desktop**: Installed, configured, and actively running (`docker info`)
4. **Git**: Installed and configured (`git --version`)

---

## 3. Initial Project Setup (Step-by-Step)

Follow these steps sequentially to set up and run the entire development environment from scratch.

### Step 1: Clone and Install Dependencies
Clone the repository to your local machine, navigate into the root directory, and install all workspace dependencies:
```bash
git clone https://github.com/your-org/Infrastructure-provisioning-billing-platform.git
cd Infrastructure-provisioning-billing-platform
pnpm install
```

### Step 2: Approve & Rebuild Build Scripts (pnpm rebuild)
Modern versions of pnpm (v11+) automatically quarantine packages with build scripts (such as esbuild, prisma, and @prisma/engines) for supply-chain security. You must authorize and build them.

Verify that your root `pnpm-workspace.yaml` allows these builds:
```yaml
packages:
  - 'apps/*'
  - 'packages/*'

allowBuilds:
  '@prisma/client': true
  '@prisma/engines': true
  esbuild: true
  prisma: true
```

Run the rebuild command to compile native binaries:
```bash
pnpm rebuild
```

### Step 3: Configure Environment Files
Each application requires its own `.env` file to communicate across services. Copy the provided templates to create your local configurations.

**Windows (PowerShell):**
```powershell
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/customer-portal/.env.example apps/customer-portal/.env
Copy-Item apps/admin-portal/.env.example apps/admin-portal/.env
```

**macOS / Linux:**
```bash
cp apps/api/.env.example apps/api/.env
cp apps/customer-portal/.env.example apps/customer-portal/.env
cp apps/admin-portal/.env.example apps/admin-portal/.env
```

**Environment Configurations (Verify your apps/api/.env):**
Ensure your backend environment variables are set correctly for the database and authentication:
```env
DATABASE_URL="postgresql://salad_admin:salad_secret_password@localhost:5432/serversalad_db?schema=public"
JWT_SECRET="salad_super_secret_jwt_key_2026_replace_in_prod"
JWT_EXPIRES_IN="7d"
PORT=4000
NODE_ENV=development

# WHM / cPanel API Credentials (Required for provisioning later)
WHM_HOST="https://your-whm-server:2087"
WHM_USERNAME="root"
WHM_API_TOKEN="your_whm_token_here"
```

### Step 4: Start the PostgreSQL Docker Container
Make sure Docker Desktop is running, then start the PostgreSQL container in detached mode from the project root:
```bash
docker compose up -d
```

Verify that the container is healthy and running on port 5432:
```bash
docker ps
```
Expected output: A container named `salad_postgres_dev` with status `Up` mapping `0.0.0.0:5432->5432/tcp`.

### Step 5: Run Migrations & Seed the Database
Navigate into `apps/api` to execute database migrations. This creates the SQL tables, applies relations, and populates the initial seed records (default admin account, base hosting packages).
```bash
cd apps/api
# Apply SQL migrations to the Docker database and generate Prisma Client
npx prisma migrate dev

# Populate baseline admin user and hosting packages
npx prisma db seed

# Return to root directory
cd ../..
```

**Default Seed Credentials:**
*   **Admin Email:** `admin@serversalad.com`
*   **Admin Password:** `Admin@123456`
*   **Role:** `ADMIN`

### Step 6: Start Development Servers
From the root folder, run all three applications simultaneously via Turborepo:
```bash
pnpm dev
```
Your applications will be accessible at:
*   Customer Portal: `http://localhost:3000`
*   Admin Portal: `http://localhost:3001`
*   API Backend: `http://localhost:4000`

---

## 4. Daily Development Workflows

### Running Single Applications
To run a specific service without launching the entire suite, use Turborepo filters from the root directory:
```bash
# Run only NestJS Backend
pnpm --filter api dev

# Run only Customer Portal
pnpm --filter customer-portal dev

# Run only Admin Portal
pnpm --filter admin-portal dev
```

### Database Management (Prisma)
All Prisma commands must be run inside `apps/api`:

**Open Visual Database Inspector (Prisma Studio):**
```bash
cd apps/api
npx prisma studio
```
Opens a browser interface at `http://localhost:5555` to view, edit, and insert records directly.

**Creating a New Database Migration:**
When modifying `apps/api/prisma/schema.prisma`:
```bash
cd apps/api
npx prisma migrate dev --name describe_your_change
```
Commit both `schema.prisma` and the new generated SQL folder in `prisma/migrations/` to Git.

**Pulling Changes from Teammates:**
When pulling branches with new database migrations:
```bash
git pull origin main
cd apps/api
npx prisma migrate dev
```

**Resetting Local Database:**
If your local development database becomes corrupted or out of sync:
```bash
cd apps/api
npx prisma migrate reset
```
This command drops the database, re-applies all migrations in order, and automatically re-executes `prisma/seed.ts`.

---

## 5. Docker Container Management

Commands to control the local PostgreSQL service from the project root:
```bash
# Start container
docker compose up -d

# Stop container (preserves database data)
docker compose stop

# Stop and remove container (preserves database volume)
docker compose down

# View live container logs
docker compose logs -f postgres

# Stop container and wipe all database data completely
docker compose down -v
```

---

## 6. Code Standards & Git Workflow

### Branch Naming Conventions
*   `feat/<feature-name>`: New functionality (e.g., `feat/cpanel-provisioning`)
*   `fix/<bug-name>`: Bug fixes (e.g., `fix/invoice-subtotal-calculation`)
*   `chore/<task-name>`: Config, dependencies, documentation (e.g., `chore/docker-compose-redis`)

### Pre-Commit Checklist
Before committing or creating a Pull Request, run the workspace linting and type checking checks from root:
```bash
# Run linter
pnpm lint

# Run TypeScript compilation checks
pnpm check-types

# Format codebase
pnpm format
```

---

## 7. Troubleshooting Common Errors

**Error: Module '@prisma/client' has no exported member 'Role'**
*   **Cause:** Prisma Client has not generated TypeScript types from the updated `schema.prisma`, or the editor's TypeScript cache is stale.
*   **Fix:**
    ```bash
    cd apps/api
    npx prisma generate
    ```
    Then reload your editor window:
    In VS Code or Cursor: Press `Ctrl + Shift + P` (or `Cmd + Shift + P` on macOS) -> type `Developer: Reload Window` -> press Enter.

**Error: Bind for 0.0.0.0:5432 failed: port is already allocated**
*   **Cause:** A standalone PostgreSQL instance is running directly on your host machine outside Docker.
*   **Fix:**
    *   **Windows:** Press `Win + R`, type `services.msc`, locate `postgresql-x64-*`, right-click, and select Stop.
    *   **macOS:** Run `brew services stop postgresql`
    *   **Linux:** Run `sudo systemctl stop postgresql`

**Error: [ERR_PNPM_IGNORED_BUILDS]**
*   **Cause:** pnpm has blocked post-install execution scripts for security reasons.
*   **Fix:** Ensure packages are added to `allowBuilds` in `pnpm-workspace.yaml` and execute:
    ```bash
    pnpm rebuild
    ```