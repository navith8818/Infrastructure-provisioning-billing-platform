# Server Salad — Infrastructure Provisioning & Billing Platform

## Project Overview

**Server Salad** is an all-in-one cloud hosting, automated infrastructure provisioning, and billing management platform. It bridges the gap between customer-facing web hosting sales and backend server infrastructure—eliminating manual account setup, disconnected billing spreadsheets, and scattered server monitoring.

Instead of relying on separate third-party tools for storefront sales, customer management, server control panels, and invoicing, Server Salad unifies the entire hosting lifecycle into one platform:

- **Public Storefront (`apps/website`)** — Showcases live hosting tiers (Shared Web Hosting and VPS Hosting), walks customers through a guided service configuration wizard, validates carts against live catalog pricing, and handles checkout.
- **Customer Portal (`apps/customer-portal`)** — Gives customers a self-service workspace to view active hosting services, monitor live disk and bandwidth usage, access their control panel, manage billing and invoices, and update account security and profile settings.
- **Administration Portal (`apps/admin-portal`)** — Enables internal staff to manage hosting products and pricing tiers, register and monitor physical or virtual servers (HestiaCP, WHM/cPanel, Proxmox VE, Virtualizor), control server groups and auto-allocation, manage customers, administer staff roles, and review operational health metrics.
- **Core Backend API (`apps/api`)** — Enforces authentication, role-based access control (RBAC), authoritative server-side pricing, order and payment integrity, encrypted server credential storage, live infrastructure telemetry, and audit logging backed by PostgreSQL and Redis.

---

## Core Idea

Most small-to-mid-scale hosting providers face the same operational bottleneck: a customer buys a plan on a website, someone manually logs into a server control panel to create the hosting account, another person generates invoices, and no one notices when a server runs low on capacity or goes offline until customers complain.

**Server Salad automates and connects every stage of that lifecycle:**

1. **Dynamic Catalog Driven by Admins** — Every plan shown on the public website comes directly from the database. Admins control product availability, visibility, pricing, resource limits, and display order without touching code.
2. **Guided Ordering With Authoritative Pricing** — Customers configure their hosting setup, domain, email, and backups step by step. Before payment, the backend independently validates product availability, domain limits, and exact pricing so totals can never be tampered with on the client side.
3. **Capacity-Aware Infrastructure Management** — Servers are organized into groups with live health checks, encrypted API credentials, and auto-allocation toggles, ensuring new accounts are only routed to healthy servers with available capacity.
4. **Unified Customer & Staff Operations** — Customers monitor their services, usage, and billing in one portal, while administrators oversee infrastructure, customers, products, and staff permissions with full audit trails.

---

## End-to-End User Flow

### 1. Customer Journey (Discovery to Active Hosting)

```mermaid
flowchart LR
    A[Visit Website] --> B[Browse Web or VPS Plans]
    B --> C[Account Sign Up / OTP Verification]
    C --> D[Guided Order Setup]
    D --> E[Cart Validation & Checkout]
    E --> F[Order Confirmation]
    F --> G[Manage Service in Customer Portal]
```

1. **Discover & Compare Plans**
   - A visitor lands on the Server Salad website and explores **Web Hosting (Shared)** or **VPS Hosting** categories.
   - On the pricing page, they compare live tiers fetched directly from the database and switch between **Monthly** and **Annual** billing cycles.
2. **Account Registration & Verification**
   - New customers register through a verified multi-step flow: email entry, 6-digit email OTP verification, and account creation (or sign in to an existing account).
3. **Guided 5-Step Service Configuration**
   - **Step 1 — Setup Mode:** Choose between starting a fresh hosting account or requesting a free website migration with existing host details.
   - **Step 2 — Domain Configuration:** Connect an existing domain (with DNS nameserver guidance) or add a new domain, validated against the selected plan's domain limit.
   - **Step 3 — Business Email (Optional):** Attach an optional domain email plan and assign it to a connected domain.
   - **Step 4 — Automated Backups (Optional):** Enable or disable daily cloud backup snapshots.
   - **Step 5 — Review:** Inspect the complete service tree—primary domain, hosting tier, SSL, add-ons, and billing summary—before moving to the cart.
4. **Authoritative Cart Validation & Checkout**
   - On the Cart page, the backend re-verifies that the selected product is published and available, validates all domains, and calculates the authoritative total.
   - If a price changed in the catalog while the customer was configuring, the system notifies them and requires confirmation before checkout.
   - At Checkout, the customer confirms billing details and submits payment (with idempotency protection preventing duplicate orders or double charges), then lands on the Order Confirmation page.
5. **Self-Service Management (Customer Portal)**
   - Once active, the customer logs into the **Customer Portal** to view their hosting services, check live disk and bandwidth usage synced from the hosting node, review invoices and payment methods, and manage profile details, password, and notification preferences.

---

### 2. Administrator & Operations Flow

1. **Infrastructure Onboarding & Live Monitoring**
   - Operations staff register hosting nodes (HestiaCP or WHM/cPanel) and optional hypervisor telemetry sources (Proxmox VE or Virtualizor) using AES-256-GCM encrypted credentials.
   - Servers are grouped into **Server Groups** with allocation controls (`ACTIVE`, `MAINTENANCE`, `DISABLED`, `OFFLINE`) and live resource/health tracking visible on the Admin Dashboard.
2. **Product & Package Management**
   - Administrators create, edit, reorder, publish, unpublish, archive, or toggle purchase availability for Web Hosting and VPS Hosting products.
   - Any change immediately reflects on the public pricing page and is strictly enforced during cart validation and checkout.
3. **Customer, Staff & Security Governance**
   - Staff manage customer accounts, inspect services and billing records, and operate under strict Role-Based Access Control (`ADMIN`, `OPERATIONAL_STAFF`, `SUPPORT_AGENT`, `BILLING_STAFF`) with isolated portal sessions and administrative audit logging.

---

## Key Platform Capabilities

- **Multi-Portal Architecture:** Dedicated Public Website, Customer Portal, and Admin Portal communicating with a single NestJS API.
- **Role-Based Access Control (RBAC):** Separate customer and admin authentication realms with HttpOnly refresh cookies, short-lived access tokens, and permission-scoped admin routes.
- **Encrypted Infrastructure Credentials:** Control panel and hypervisor API keys are encrypted at rest and never exposed in API responses or logs.
- **Authoritative Server-Side Billing Logic:** Integer-cent pricing, server-side cart validation, and idempotent order/payment processing prevent client-side price tampering and duplicate transactions.
- **Live Server & Usage Telemetry:** Real-time CPU, memory, storage, service status, and customer quota visibility across hosting nodes.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend Portals** | Next.js (App Router), React, TypeScript, Tailwind CSS |
| **Backend API** | NestJS, TypeScript, Prisma ORM |
| **Database & Cache** | PostgreSQL 16, Redis 7 |
| **Infrastructure Integrations** | HestiaCP, WHM/cPanel, Proxmox VE, Virtualizor |
| **Containerization & Monorepo** | Docker Compose, Turborepo, pnpm Workspaces |

---

## Team Members

| Name | Index Number |
| :--- | :--- |
| Ranviru M.D.N | 244173D |
| Weerakkodi T.W.D.N | 244218X |
| Dayarathna M.W.G.M.T | 244041X |
| Sandaruwan D.M.S.C | 244189G |
| Disanayake D.M.N.T | 244048B |