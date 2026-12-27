# Server Salad

> **Infrastructure Provisioning & Billing Platform** — From plan selection to a live server, managed in one unified system.

---

## Core Idea

**Server Salad** unifies hosting sales, customer self-service, billing, and real server infrastructure into a single platform. It replaces disconnected storefront scripts, manual control panel account creation, and separate monitoring tools with one connected system.

| Problem Solved | How Server Salad Solves It |
| :--- | :--- |
| Disconnected sales & server setup | Storefront plans, cart totals, and checkout are driven directly by the live database catalog |
| Client-side price tampering | Backend validates product availability, domain limits, and exact pricing in integer cents |
| Manual server & capacity tracking | Live HestiaCP, WHM/cPanel, Proxmox VE, and Virtualizor integrations with auto-allocation controls |
| Scattered admin & customer tools | Three dedicated portals backed by one secure, role-governed API |

---

## Platform Architecture

```mermaid
flowchart TB
    subgraph Portals["Frontend Portals (Next.js)"]
        WEB["Public Website"]
        CUST["Customer Portal"]
        ADMIN["Admin Portal"]
    end

    subgraph Core["Core Backend"]
        API["NestJS API (Auth, RBAC, Catalog, Orders, Telemetry)"]
    end

    subgraph Data["Data & Messaging"]
        DB[("PostgreSQL (Prisma ORM)")]
        REDIS[("Redis")]
        MAIL["Resend (OTP & Email)"]
    end

    subgraph Infra["Hosting Infrastructure"]
        PANEL["Control Panels (HestiaCP / WHM)"]
        HV["Hypervisors (Proxmox VE / Virtualizor)"]
    end

    WEB --> API
    CUST --> API
    ADMIN --> API

    API --> DB
    API --> REDIS
    API --> MAIL
    API --> PANEL
    API --> HV
```

| Component | App / Service | Purpose |
| :--- | :--- | :--- |
| **Public Website** | `apps/website` | Storefront, live Web & VPS pricing, 5-step order wizard, cart validation, and checkout |
| **Customer Portal** | `apps/customer-portal` | Active hosting dashboard, live disk & bandwidth usage, billing, invoices, and profile security |
| **Admin Portal** | `apps/admin-portal` | Product & package management, server onboarding, server groups, customer directory, and staff RBAC |
| **Core API** | `apps/api` | Central REST API handling authentication, authorization, authoritative billing, telemetry, and audit logs |
| **Database & Cache** | PostgreSQL & Redis | Relational persistence for users, products, orders, servers, and metrics; cache & queue layer |

---

## User Flow

### Customer Journey

```mermaid
flowchart LR
    S1["1. Browse Plans"] --> S2["2. OTP Sign Up / Login"]
    S2 --> S3["3. 5-Step Service Setup"]
    S3 --> S4["4. Live Cart Validation"]
    S4 --> S5["5. Checkout & Confirmation"]
    S5 --> S6["6. Customer Portal"]
```

| Stage | What Happens |
| :--- | :--- |
| **1. Browse Plans** | Customer compares live Web Hosting (Shared) and VPS tiers with Monthly or Annual billing |
| **2. Verify Account** | Customer signs in or registers using 6-digit email OTP verification |
| **3. Configure Service** | Guided setup: new account or site migration, domain connection, optional business email, daily backups, and review |
| **4. Cart Validation** | Backend verifies product status, availability, domain limits, and authoritative server-side totals |
| **5. Checkout** | Customer confirms billing details and completes idempotent order and payment processing |
| **6. Self-Service** | Customer manages hosting services, checks live server usage, views invoices, and updates security in the Customer Portal |

---

### Admin & Operations Journey

| Area | Capabilities |
| :--- | :--- |
| **Product Management** | Create, edit, reorder, publish, unpublish, archive, and toggle order availability for Web & VPS plans |
| **Infrastructure & Telemetry** | Register HestiaCP / WHM nodes and Proxmox VE / Virtualizor hypervisors with AES-256-GCM encrypted credentials |
| **Allocation & Groups** | Organize nodes into Server Groups, monitor CPU/RAM/disk health, and control auto-allocation |
| **Customers & Staff RBAC** | Manage customer accounts, assign staff roles (`ADMIN`, `OPERATIONAL_STAFF`, `SUPPORT_AGENT`, `BILLING_STAFF`), and track actions via audit logs |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS |
| **Backend** | NestJS, TypeScript, Prisma ORM |
| **Database & Cache** | PostgreSQL 16, Redis 7 |
| **Infrastructure APIs** | HestiaCP, WHM / cPanel, Proxmox VE, Virtualizor |
| **Email & Security** | Resend, JWT + HttpOnly Cookies, RBAC, AES-256-GCM Encryption |
| **Testing & Tooling** | Vitest, Testing Library, Turborepo, pnpm, Docker Compose |

---

## Team

| Name | Index Number |
| :--- | :--- |
| Ranviru M.D.N | 244173D |
| Weerakkodi T.W.D.N | 244218X |
| Dayarathna M.W.G.M.T | 244041X |
| Sandaruwan D.M.S.C | 244189G |
| Disanayake D.M.N.T | 244048B |