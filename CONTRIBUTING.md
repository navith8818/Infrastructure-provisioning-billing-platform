# Developer Onboarding Guide — Server Salad Platform

Welcome to the **Server Salad** engineering team! This guide walks you through setting up your local environment from scratch, booting all services, managing database migrations, and understanding our daily Git and development workflows.

---

## 1. System Architecture & Local Ports

Our platform is structured as a **Turborepo monorepo** with three distinct applications and an isolated local PostgreSQL database:

| Service | Technology | Port | Directory | Access URL / Connection |
| :--- | :--- | :--- | :--- | :--- |
| **API Backend** | NestJS / TypeScript | `4000` | `apps/api` | `http://localhost:4000` |
| **Customer Portal** | Next.js (App Router) | `3000` | `apps/customer-portal` | `http://localhost:3000` |
| **Admin Portal** | Next.js (App Router) | `3001` | `apps/admin-portal` | `http://localhost:3001` |
| **PostgreSQL** | Docker (Alpine 16) | `5432` | Root `docker-compose.yml` | `localhost:5432/serversalad_db` |
| **Prisma Studio** | Database Web GUI | `5555` | Run from `apps/api` | `http://localhost:5555` |

---

## 2. Prerequisites

Install and verify these tools before proceeding:

* **Node.js**: `v22.16.0` or higher (`node -v`)
* **pnpm**: `v11.x` (`npm install -g pnpm`)
* **Docker Desktop**: Installed and actively running (`docker info`)
* **Git**: Installed and configured with your GitHub account

---

## 3. First-Time Setup (Step-by-Step)

### Step 1: Clone the Repository
```bash
git clone [https://github.com/your-org/Infrastructure-provisioning-billing-platform.git](https://github.com/your-org/Infrastructure-provisioning-billing-platform.git)
cd Infrastructure-provisioning-billing-platform