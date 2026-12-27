# Server Salad

**From plan selection to a live server — all in one place.**

Running a web hosting service usually means juggling disconnected tools: a website for selling plans, a control panel for manually setting up accounts, spreadsheets for billing, and separate dashboards to check if servers are still alive.

**Server Salad** brings the entire hosting lifecycle under one roof. It connects a public storefront, a customer self-service portal, and an internal operations panel to a single backend that manages products, orders, billing, and live server infrastructure.

---

## How It Works

### For Customers
1. **Pick a Plan** — Browse live Web Hosting and VPS tiers on the website, pulled straight from the database.
2. **Verify & Sign In** — Create an account with 6-digit email OTP verification or sign in to an existing one.
3. **Configure the Service** — Walk through a simple 5-step setup: new account or site migration, domain setup, optional business email, daily backups, and a final review.
4. **Verified Checkout** — Before payment, the backend re-checks plan availability, domain limits, and exact pricing so totals are always accurate and protected from tampering.
5. **Manage Everything in One Portal** — Once active, customers sign in to the Customer Portal to track live disk and bandwidth usage, manage services, view invoices, and update account security.

### For Admins & Operations
- **Manage Products Live** — Create, edit, reorder, publish, or pause Web and VPS plans; changes appear immediately on the storefront and checkout.
- **Monitor Real Infrastructure** — Connect HestiaCP / WHM servers and Proxmox VE / Virtualizor nodes with encrypted credentials, group servers for allocation, and track live CPU, RAM, storage, and status.
- **Control Access Safely** — Separate admin and customer sessions, role-based permissions (`ADMIN`, `OPERATIONAL_STAFF`, `SUPPORT_AGENT`, `BILLING_STAFF`), and audit logs for administrative actions.

---

## Inside the Platform

- **Website** — Public storefront, live pricing, guided order setup, and checkout.
- **Customer Portal** — Hosting dashboard, live resource usage, billing, and profile settings.
- **Admin Portal** — Infrastructure monitoring, server groups, product management, customer directory, and staff access control.
- **Core API** — NestJS + Prisma + PostgreSQL + Redis powering authentication, catalog, orders, telemetry, and security.

---

## Team

| Name | Index Number |
| :--- | :--- |
| Ranviru M.D.N | 244173D |
| Weerakkodi T.W.D.N | 244218X |
| Dayarathna M.W.G.M.T | 244041X |
| Sandaruwan D.M.S.C | 244189G |
| Disanayake D.M.N.T | 244048B |