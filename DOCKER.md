# 🐳 Docker Setup Guide — Server Salad Cloud Services

This guide provides everything needed to run the entire Server Salad platform using Docker. With this setup, any team member can launch the entire stack (PostgreSQL, Redis, NestJS API, Customer Portal, Admin Portal, and Website) with a single command.

---

## 🚀 Quick Start (1-Minute Setup)

### 1. Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running.
- Git.

### 2. Copy the Environment File
Copy the example environment file at the root of the project:

```bash
# On Linux / macOS / Git Bash / PowerShell:
cp .env.example .env
```

*(The default credentials in `.env.example` work out of the box for local development).*

### 3. Start All Services
```bash
docker compose up --build
```

That's it! Docker will:
1. Start **PostgreSQL 16** and wait for it to be healthy.
2. Start **Redis 7** for queues and WebSockets.
3. Build and launch **NestJS API** on port `4000` (auto-running Prisma migrations and generating the Prisma Client).
4. Launch **Customer Portal** on `http://localhost:3000`.
5. Launch **Admin Portal** on `http://localhost:3001`.
6. Launch **Website** on `http://localhost:3002`.

---

## 🌐 Service URLs & Ports

| Service | Port | URL | Description |
|---|---|---|---|
| **Customer Portal** | `3000` | [http://localhost:3000](http://localhost:3000) | Authenticated customer dashboard |
| **Admin Portal** | `3001` | [http://localhost:3001](http://localhost:3001) | Staff & operational admin portal |
| **Marketing Website** | `3002` | [http://localhost:3002](http://localhost:3002) | Public website & product catalog |
| **Backend API** | `4000` | [http://localhost:4000](http://localhost:4000) | NestJS REST API & Swagger |
| **PostgreSQL** | `5432` | `localhost:5432` | Database (`serversalad_db`) |
| **Redis** | `6379` | `localhost:6379` | Cache, WebSockets & BullMQ |

---

## ⚡ Useful Docker Commands

### Run in Background (Detached Mode)
```bash
docker compose up -d
```

### View Live Logs
```bash
# View logs from all services
docker compose logs -f

# View logs from a specific service (e.g. api)
docker compose logs -f api
```

### Stop All Services
```bash
docker compose down
```

### Reset Database & Containers (Fresh Start)
To wipe the database volume and rebuild clean:
```bash
docker compose down -v
docker compose up --build
```

---

## 🛠️ Working with Database & Prisma inside Docker

### Seed the Database (Creates Default Super Admin)
The database includes a pre-configured seed script with an admin account:
- **Email:** `admin@serversalad.com`
- **Password:** `Admin@123456`

To run the seed inside the running container:
```bash
docker compose exec api pnpm exec prisma db seed
```

### Run Prisma Studio (Database GUI)
```bash
docker compose exec api pnpm exec prisma studio
```
Then open [http://localhost:5555](http://localhost:5555) in your browser.

### Create a New Migration
When schema changes are made to `apps/api/prisma/schema.prisma`:
```bash
docker compose exec api pnpm exec prisma migrate dev --name <migration_name>
```

---

## 💻 Hybrid Mode (Optional)
If a team member prefers running the Next.js apps or NestJS locally on their machine for debugging with IDE breakpoints, they can spin up **only the database & redis** in Docker:

```bash
# Start only PostgreSQL and Redis:
docker compose up -d postgres redis

# Then in a local terminal:
pnpm install
pnpm dev
```
