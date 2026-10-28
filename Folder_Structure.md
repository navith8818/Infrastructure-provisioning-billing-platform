# Server Salad Cloud Services — Master Project Architecture & Complete Folder Structure Specification

**Document Version:** `2.0.0`  
**System Architecture:** Production Monorepo (pnpm Workspaces + Turborepo + Docker Compose)  
**Target Platform:** Internal Cloud Hosting Provisioning, Automated Billing, Customer Portal & Support Platform  
**Reference Source:** Analyzed and ported from `New folder` (`web-portal`, `customer-portal`, `admin-portal`, `API_CONTRACT.md`, and `prisma/schema.prisma`).

---

## 1. High-Level Monorepo Architecture

The monorepo is partitioned into three Next.js 16 frontend applications, one centralized NestJS REST & WebSocket API, Prisma ORM database management, and shared workspace packages.

```
Infrastructure-provisioning-billing-platform/
├── .github/                       # CI/CD Workflows (Lint, Test, Docker Build)
├── apps/
│   ├── api/                       # NestJS API (Port 4000)
│   ├── website/                   # Public Marketing & Order Flow (Port 3002)
│   ├── customer-portal/           # Authenticated Client Area (Port 3000)
│   └── admin-portal/              # Staff & Operational Management (Port 3001)
├── packages/
│   ├── shared-types/              # Shared Enums, DTOs, API Interfaces
│   ├── ui/                        # Shared Design System Primitives
│   ├── eslint-config/             # Unified ESLint Configs
│   └── typescript-config/         # Strict TypeScript Base Configs
├── docker-compose.yml             # Local Multi-Container Orchestration
├── pnpm-workspace.yaml            # Monorepo Workspace Definitions
├── turbo.json                     # Turborepo Build & Pipeline Caching
└── package.json                   # Root Dependencies & Orchestration Scripts
```

---

## 2. Public Website (`apps/website`)

**Purpose:** Public-facing marketing storefront, dynamic hosting product catalog, interactive cloud datacenter map, and the complete 8-step hosting order & provisioning configuration workflow.

```
apps/website/
├── public/
│   ├── assets/
│   │   ├── images/
│   │   │   ├── Base_Image.jpeg
│   │   │   ├── Reveal_Image.jpeg
│   │   │   └── datacenter-hero.webp
│   │   └── maps/
│   │       ├── World_map_blank_without_borders.svg
│   │       └── World_map_blank_without_borders.jpg
│   ├── favicon.ico
│   └── logo.svg
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── layout.tsx                     # Auth card shell (background glow, branding)
│   │   │   ├── login/
│   │   │   │   └── page.tsx                   # Customer login page with social auth & MFA
│   │   │   └── register/
│   │   │       └── page.tsx                   # Registration with password strength meter
│   │   ├── (marketing)/
│   │   │   ├── about/
│   │   │   │   └── page.tsx                   # Company overview & SLA guarantees
│   │   │   ├── contact/
│   │   │   │   └── page.tsx                   # Contact form & sales inquiries
│   │   │   ├── faq/
│   │   │   │   └── page.tsx                   # Accordion-style knowledgebase FAQ
│   │   │   ├── pricing/
│   │   │   │   └── page.tsx                   # Full comparison matrix with billing cycle switch
│   │   │   ├── privacy/
│   │   │   │   └── page.tsx                   # Privacy policy & PCI-DSS compliance note
│   │   │   ├── terms/
│   │   │   │   └── page.tsx                   # Terms of service & acceptable use policy
│   │   │   └── page.tsx                       # Homepage: Hero, Interactive Datacenter Map, Hosting Tiers, Testimonials
│   │   ├── order/
│   │   │   ├── layout.tsx                     # Order flow wrapper with stepper & live summary drawer
│   │   │   ├── setup/
│   │   │   │   └── page.tsx                   # Step 1: Datacenter region & billing cycle selection
│   │   │   ├── domain/
│   │   │   │   └── page.tsx                   # Step 2: Register, Transfer, or Existing domain search
│   │   │   ├── email/
│   │   │   │   └── page.tsx                   # Step 3: Professional mailboxes & SpamAssassin add-ons
│   │   │   ├── backup/
│   │   │   │   └── page.tsx                   # Step 4: Automated cloud snapshot backup configurations
│   │   │   ├── review/
│   │   │   │   └── page.tsx                   # Step 5: Itemized cart review, tax calculation, promo code
│   │   │   ├── checkout/
│   │   │   │   └── page.tsx                   # Step 6: Customer info & PayHere Hosted Checkout modal
│   │   │   ├── processing/
│   │   │   │   └── page.tsx                   # Step 7: Real-time provisioning queue progress bar & polling
│   │   │   └── success/
│   │   │       └── page.tsx                   # Step 8: Order activated, cPanel SSO credentials & portal link
│   │   ├── globals.css                        # Tailwind CSS imports & custom animations
│   │   └── layout.tsx                         # Root website layout (Header, Nav, Footer, Notifications)
│   ├── components/
│   │   ├── auth/
│   │   │   ├── AuthAlert.tsx                  # Error/warning banners for authentication forms
│   │   │   ├── AuthCard.tsx                   # Glassmorphic card container with gradient borders
│   │   │   ├── AuthDivider.tsx                # 'Or continue with' divider with subtle line
│   │   │   ├── PasswordStrengthMeter.tsx      # Real-time zxcvbn password security meter
│   │   │   └── SocialAuthButton.tsx           # Google, GitHub SSO button variants
│   │   ├── home/
│   │   │   ├── HeroSection.tsx                # Dynamic headline, primary CTAs, trust badges
│   │   │   ├── HostingTierTabs.tsx            # Web, WordPress, Cloud VPS, Dedicated tabs
│   │   │   ├── DatacenterMap.tsx              # Interactive world map with ping latency tooltips
│   │   │   ├── FeaturesGrid.tsx               # NVMe storage, cPanel, 99.99% uptime, free SSL cards
│   │   │   ├── TestimonialsCarousel.tsx       # Verified customer reviews & rating stars
│   │   │   └── CtaBanner.tsx                  # Final conversion banner before footer
│   │   ├── layout/
│   │   │   ├── Header.tsx                     # Responsive navigation bar with mega-menus
│   │   │   ├── MobileNav.tsx                  # Slide-over mobile drawer navigation
│   │   │   ├── Footer.tsx                     # Multi-column footer with legal and status links
│   │   │   └── CurrencySelector.tsx           # Multi-currency toggle (USD / LKR / EUR)
│   │   ├── order/
│   │   │   ├── OrderStepper.tsx               # Responsive 8-step progress tracker
│   │   │   ├── OrderSummarySidebar.tsx        # Sticky cart summary with instant price updates
│   │   │   ├── DomainSearchResult.tsx         # Domain availability badge with pricing
│   │   │   ├── DatacenterSelector.tsx         # Location cards (US, EU, SG, etc.) with latency badge
│   │   │   ├── BillingCycleSelector.tsx       # Monthly / Annual / Triennial discounts toggle
│   │   │   ├── AddonCheckboxCard.tsx          # Card for add-ons (Dedicated IP, Extra Disk, Mail)
│   │   │   └── PayHereModalTrigger.tsx        # Hosted SDK bridge invoking `payhere.startPayment()`
│   │   └── ui/
│   │       ├── Button.tsx                     # Primary, secondary, outline, danger variants
│   │       ├── Checkbox.tsx                   # Accessible custom checkbox
│   │       ├── FormInput.tsx                  # Floating label text input with error states
│   │       ├── PasswordInput.tsx              # Input with show/hide password toggle
│   │       ├── Badge.tsx                      # Pill tags for discounts and statuses
│   │       ├── Modal.tsx                      # Accessible dialog with backdrop blur
│   │       └── Spinner.tsx                    # Lightweight SVG loading indicator
│   ├── context/
│   │   └── OrderContext.tsx                   # Global order state, cart items, selected options, PayHere hash
│   ├── hooks/
│   │   ├── useDomainSearch.ts                 # Debounced domain lookup hook
│   │   ├── useOrderCart.ts                    # Cart recalculation & item management hook
│   │   └── useProvisioningTracking.ts         # Polling hook for `/api/v1/orders/:id/tracking`
│   ├── lib/
│   │   ├── api.ts                             # Axios/fetch client configured with base URL & interceptors
│   │   ├── auth-validation.ts                 # Zod validation schemas for login and registration
│   │   ├── payhere.ts                         # Script loader & types for PayHere JavaScript SDK
│   │   └── utils.ts                           # Tailwind `cn()` helper & currency formatters
│   └── types/
│       ├── order.ts                           # Client order flow types & form interfaces
│       └── product.ts                         # Product tier & add-on interfaces
├── Dockerfile                                 # Multi-stage Dockerfile (deps, dev, builder, runner)
├── next.config.ts                             # Next.js config with Webpack polling (poll: 200)
├── postcss.config.mjs                         # PostCSS Tailwind plugin configuration
├── package.json
└── tsconfig.json
```

---

## 3. Customer Portal (`apps/customer-portal`)

**Purpose:** Authenticated client dashboard for self-service hosting management, automated cPanel/WHM Single-Sign-On, disk/bandwidth usage meters, invoices, PayHere saved payment methods, support tickets, and live chat.

```
apps/customer-portal/
├── public/
│   ├── favicon.ico
│   └── logo.svg
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── login/
│   │   │   │   └── page.tsx                   # Dedicated customer portal login / SSO redirect
│   │   │   └── reset-password/
│   │   │       └── page.tsx                   # Password reset workflow
│   │   ├── (dashboard)/
│   │   │   ├── billing/
│   │   │   │   ├── invoices/
│   │   │   │   │   ├── [id]/
│   │   │   │   │   │   └── page.tsx           # Printable PDF/HTML invoice view with 'Pay Now'
│   │   │   │   │   └── page.tsx               # Filterable table of past and pending invoices
│   │   │   │   ├── payment-methods/
│   │   │   │   │   └── page.tsx               # Saved tokenized cards via PayHere preapproval
│   │   │   │   └── page.tsx                   # Billing overview: unpaid balances, upcoming renewals
│   │   │   ├── hosting/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx               # Individual hosting service management view
│   │   │   │   ├── new/
│   │   │   │   │   └── page.tsx               # Fast order wizard to deploy new hosting service
│   │   │   │   └── page.tsx                   # Grid/List of all active, suspended, and pending services
│   │   │   ├── domains/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx               # DNS records management & nameservers editor
│   │   │   │   └── page.tsx                   # Managed domains list, auto-renewal toggles
│   │   │   ├── support/
│   │   │   │   ├── tickets/
│   │   │   │   │   ├── [id]/
│   │   │   │   │   │   └── page.tsx           # Ticket thread, staff replies, file attachments
│   │   │   │   │   ├── new/
│   │   │   │   │   │   └── page.tsx           # Open new support ticket form
│   │   │   │   │   └── page.tsx               # Filterable tickets table (Open, Answered, Closed)
│   │   │   │   └── chat/
│   │   │   │       └── page.tsx               # Real-time WebSocket customer support live chat
│   │   │   ├── profile/
│   │   │   │   └── page.tsx                   # Contact details, billing address, SSH keys, password
│   │   │   ├── activity/
│   │   │   │   └── page.tsx                   # Account activity & security audit logs
│   │   │   ├── layout.tsx                     # Authenticated customer layout (Sidebar, Navbar, Chat Floating Widget)
│   │   │   └── page.tsx                       # Dashboard: Quick stats, active services, open tickets, unpaid invoices
│   │   ├── globals.css
│   │   └── layout.tsx                         # Root app layout
│   ├── components/
│   │   ├── billing/
│   │   │   ├── AddPaymentMethodModal.tsx      # PayHere preapproval hosted modal trigger
│   │   │   ├── BillingAddressCard.tsx         # Displays active company and tax billing address
│   │   │   ├── BillingOverview.tsx            # Metrics: Unpaid total, active subscriptions count
│   │   │   ├── EditBillingAddressModal.tsx    # Modal form to update tax ID & address
│   │   │   ├── InvoiceDetailModal.tsx         # Quick view modal showing itemized charges
│   │   │   ├── InvoicesList.tsx               # Data table with status badges (PAID, UNPAID, CANCELLED)
│   │   │   └── PaymentMethodsList.tsx         # List of masked cards (Visa **** 1234) with delete action
│   │   ├── chat/
│   │   │   ├── FloatingChatWidget.tsx         # Minimizable bottom-right live chat bubble
│   │   │   ├── ChatWindow.tsx                 # Real-time message list with agent typing indicator
│   │   │   ├── ChatMessageBubble.tsx          # Differentiated customer vs agent bubbles
│   │   │   └── ChatInputBar.tsx               # Input with file attachment button & emoji picker
│   │   ├── dashboard/
│   │   │   ├── AddWebsiteDialog.tsx           # Quick modal to add an addon domain/website
│   │   │   ├── DeleteConfirmDialog.tsx        # High-security confirmation dialog for deletion
│   │   │   ├── HostingDashboard.tsx           # Top-level hosting dashboard container
│   │   │   ├── HostingMetrics.tsx             # CPU load, RAM usage, Inode counters
│   │   │   ├── HostingOverview.tsx            # Server hostname, IP address, nameservers summary
│   │   │   ├── WebsiteActionsMenu.tsx         # Context dropdown (cPanel SSO, File Manager, Backup)
│   │   │   ├── WebsiteDetailsDialog.tsx       # Modal showing PHP version, SSL status, document root
│   │   │   ├── WebsiteList.tsx                # Filterable list of hosted websites/domains
│   │   │   └── WebsiteRow.tsx                 # Individual website row with quick action buttons
│   │   ├── drawer/
│   │   │   ├── HostingManagementDrawer.tsx    # Slide-out drawer for in-depth service administration
│   │   │   ├── HostingUsageSection.tsx        # Visual meters for SSD Disk and Bandwidth
│   │   │   ├── FileStorageSection.tsx         # Disk allocation breakdown (Files, DB, Mail)
│   │   │   ├── RenewalSection.tsx             # Next due date, billing cycle, 'Renew Early' button
│   │   │   ├── AdvancedOptionsSection.tsx     # PHP selector, SSH access toggle, Cron jobs link
│   │   │   └── HestiaAccessSection.tsx        # One-click direct SSO to cPanel / WHM panel
│   │   ├── navigation/
│   │   │   ├── Navbar.tsx                     # Top bar with breadcrumbs & search
│   │   │   ├── Sidebar.tsx                    # Collapsible main navigation sidebar
│   │   │   ├── ProfileMenu.tsx                # User avatar dropdown (Settings, Dark mode, Logout)
│   │   │   ├── NotificationsPopover.tsx       # Unread notification dropdown with mark-as-read
│   │   │   ├── EditProfileModal.tsx           # Edit phone, company, and notification preferences
│   │   │   └── ChangePasswordModal.tsx        # Secure password change with current password check
│   │   ├── profile/
│   │   │   ├── ProfileHeader.tsx              # Account avatar, customer ID, member-since badge
│   │   │   ├── PersonalDetailsSection.tsx     # Name, email, phone, company details form
│   │   │   ├── SecuritySettingsSection.tsx    # 2FA Authenticator app setup, active sessions table
│   │   │   ├── NotificationsSection.tsx       # Email notification preference toggles
│   │   │   └── DangerZoneSection.tsx          # Request account closure & data export
│   │   ├── support/
│   │   │   ├── TicketTimeline.tsx             # Chronological thread of messages and attachments
│   │   │   ├── TicketReplyBox.tsx             # Rich markdown reply box with drag-and-drop upload
│   │   │   └── TicketStatusBadge.tsx          # Status tag (Customer Reply, Staff Reply, Closed)
│   │   └── ui/
│   │       ├── StatusBadge.tsx                # Standard status indicators (ACTIVE, SUSPENDED, PENDING)
│   │       ├── UsageProgress.tsx              # Progress bar with color thresholds (green, orange, red)
│   │       ├── Toast.tsx                      # Notification popups (success, error, warning)
│   │       ├── Tabs.tsx                       # Accessible tab bar
│   │       └── Card.tsx                       # Standard card container
│   ├── context/
│   │   ├── AccountContext.tsx                 # Customer profile, active services, permissions state
│   │   └── ChatContext.tsx                    # WebSocket live chat connection and unread count
│   ├── hooks/
│   │   ├── useServices.ts                     # Fetch and manage customer hosting services
│   │   ├── useInvoices.ts                     # Fetch invoices and trigger payments
│   │   ├── useLiveChat.ts                     # Socket.io connection manager for real-time chat
│   │   └── useTickets.ts                      # Support ticket query and mutation hooks
│   ├── lib/
│   │   ├── api.ts                             # Authenticated Axios client with auto-refresh token
│   │   ├── socket.ts                          # Socket.io client configured for `/chat` gateway
│   │   └── formatters.ts                      # Format bytes (GB/MB), timestamps, and money
│   └── types/
│       ├── account.ts                         # Customer profile & session types
│       ├── billing.ts                         # Invoices, transactions, and payment method interfaces
│       ├── hosting.ts                         # Hosting account, cPanel metrics, website interfaces
│       └── support.ts                         # Ticket, message, and chat session interfaces
├── Dockerfile
├── next.config.ts
├── postcss.config.mjs
├── package.json
└── tsconfig.json
```

---

## 4. Admin Portal (`apps/admin-portal`)

**Purpose:** Comprehensive operational back-office for system administrators, billing staff, and support engineers. Manages infrastructure nodes, WHM server groups, provisioning queues, customer lifecycles, tickets, and revenue reporting.

```
apps/admin-portal/
├── public/
│   ├── favicon.ico
│   └── admin-logo.svg
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   └── login/
│   │   │       └── page.tsx                   # Staff login with mandatory MFA & role detection
│   │   ├── (dashboard)/
│   │   │   ├── audit-logs/
│   │   │   │   └── page.tsx                   # Searchable audit trail of all staff and system actions
│   │   │   ├── customers/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx               # 360-degree customer inspector (services, invoices, logs)
│   │   │   │   └── page.tsx                   # Customer table with search, balance, lockout toggle
│   │   │   ├── domains/
│   │   │   │   └── page.tsx                   # All registered customer domains, registrar health
│   │   │   ├── invoices/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx               # Detailed invoice inspector, manual payment credit, void
│   │   │   │   └── page.tsx                   # Filterable invoice ledger (Paid, Unpaid, Overdue)
│   │   │   ├── live-chat/
│   │   │   │   └── page.tsx                   # Omnichannel agent chat console with queue & canned responses
│   │   │   ├── notifications/
│   │   │   │   └── page.tsx                   # System-wide broadcast alerts & template dispatcher
│   │   │   ├── orders/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx               # Order detail: fraud score, gateway payload, items
│   │   │   │   └── page.tsx                   # Orders list with instant manual approval / cancel
│   │   │   ├── packages/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx               # Edit package: WHM plan name, pricing, quotas
│   │   │   │   ├── new/
│   │   │   │   │   └── page.tsx               # Create hosting package wizard
│   │   │   │   └── page.tsx                   # Hosting product catalog table with server group bindings
│   │   │   ├── payments/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx               # Transaction inspector with PayHere raw webhook payload
│   │   │   │   └── page.tsx                   # Transaction log with filter by method & status
│   │   │   ├── provisioning/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx               # Step-by-step job log inspector with manual retry button
│   │   │   │   └── page.tsx                   # Live provisioning queue (QUEUED, RUNNING, FAILED)
│   │   │   ├── reports/
│   │   │   │   ├── revenue/
│   │   │   │   │   └── page.tsx               # MRR, ARR, churn rate, payment method breakdown charts
│   │   │   │   ├── server-usage/
│   │   │   │   │   └── page.tsx               # Hypervisor density, storage projection graphs
│   │   │   │   └── page.tsx                   # Executive analytics overview
│   │   │   ├── server-groups/
│   │   │   │   └── page.tsx                   # Allocation strategies (LEAST_UTILIZED, ROUND_ROBIN)
│   │   │   ├── servers/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx               # Server inspector: accounts count, disk health, ping test
│   │   │   │   ├── new/
│   │   │   │   │   └── page.tsx               # Add new WHM/cPanel server node
│   │   │   │   └── page.tsx                   # Infrastructure fleet list with live load indicators
│   │   │   ├── services/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx               # Service manager: Suspend, Unsuspend, Change Package, Terminate
│   │   │   │   └── page.tsx                   # All active hosting accounts across all servers
│   │   │   ├── settings/
│   │   │   │   ├── payment-gateways/
│   │   │   │   │   └── page.tsx               # PayHere Merchant ID & Secret configuration
│   │   │   │   ├── automation/
│   │   │   │   │   └── page.tsx               # Cron schedules: invoice generation, overdue suspension
│   │   │   │   └── page.tsx                   # General platform settings (Company name, currency)
│   │   │   ├── staff/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx               # Edit staff member roles and permissions
│   │   │   │   └── page.tsx                   # Staff management table (RBAC roles, active status)
│   │   │   ├── subscriptions/
│   │   │   │   └── page.tsx                   # Recurring billing contracts & next charge dates
│   │   │   ├── tickets/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx               # Staff ticket management (Internal notes, canned replies)
│   │   │   │   └── page.tsx                   # Support queue with department, priority & SLA filters
│   │   │   ├── layout.tsx                     # Admin shell (TopBar, NavDrawer, Role Simulator)
│   │   │   └── page.tsx                       # Operations dashboard: revenue cards, server health, active queue
│   │   ├── globals.css
│   │   └── layout.tsx
│   ├── components/
│   │   ├── layout/
│   │   │   ├── AdminLayout.tsx                # Core administrative wrapper
│   │   │   ├── AdminNavDrawer.tsx             # Categorized navigation (Fleet, Commerce, CRM, System)
│   │   │   ├── AdminTopBar.tsx                # Breadcrumbs, global search, alerts counter, staff profile
│   │   │   └── RoleSimulator.tsx              # Role switcher (Administrator, Staff, Support, Billing)
│   │   ├── pages/
│   │   │   ├── AuditLogsPage.tsx              # Audit logs table component with JSON diff viewer
│   │   │   ├── CustomersPage.tsx              # Customers table with balance and quick actions
│   │   │   ├── DashboardPage.tsx              # Real-time metrics grid & activity timeline
│   │   │   ├── DomainsPage.tsx                # Domains inventory with registrar sync button
│   │   │   ├── InvoicesPage.tsx               # Invoice manager with manual mark-as-paid action
│   │   │   ├── LiveChatPage.tsx               # Split-view chat console with customer context drawer
│   │   │   ├── NotificationsPage.tsx          # System notification broadcaster
│   │   │   ├── OrdersPage.tsx                 # Orders table with payment status & item count
│   │   │   ├── PackagesPage.tsx               # Hosting product catalog editor with WHM plan sync
│   │   │   ├── PaymentsPage.tsx               # Payment transaction history & refund dialog
│   │   │   ├── ProvisioningPage.tsx           # Provisioning jobs table with live status & retry
│   │   │   ├── ReportsPage.tsx                # Chart.js / Recharts visualization reports
│   │   │   ├── ServerGroupsPage.tsx           # Server group distribution rules manager
│   │   │   ├── ServersPage.tsx                # WHM/cPanel server node manager with sync tests
│   │   │   ├── ServicesPage.tsx               # Hosting service account actions (Suspend / Terminate)
│   │   │   ├── SettingsPage.tsx               # Configuration editor for platform constants
│   │   │   ├── StaffPage.tsx                  # Staff invitation modal & permission matrix
│   │   │   ├── SubscriptionsPage.tsx          # Subscription contracts management
│   │   │   └── TicketsPage.tsx                # Ticket triage table with SLA indicators
│   │   └── ui/
│   │       ├── AdminBadge.tsx                 # Color-coded status badge with dot indicator
│   │       ├── AdminButton.tsx                # Standard admin button with loading spinner
│   │       ├── AdminConfirmDialog.tsx         # Confirmation modal with required text match
│   │       ├── AdminDrawer.tsx                # Reusable side inspector drawer
│   │       ├── AdminMetricCard.tsx            # Stat card with comparison trend indicator (+12%)
│   │       ├── AdminModal.tsx                 # Standard modal dialog with header and actions
│   │       ├── AdminTable.tsx                 # Data table with sorting, search, pagination, bulk selection
│   │       ├── AdminTabs.tsx                  # Standard tabbed container
│   │       └── AdminToast.tsx                 # Staff operational feedback notifications
│   ├── context/
│   │   └── AdminDataContext.tsx               # Centralized reactive store managing operational state
│   ├── hooks/
│   │   ├── useAdminFleet.ts                   # Queries for servers and server groups
│   │   ├── useAdminProvisioning.ts            # Polling hook for live provisioning queues
│   │   ├── useAdminTickets.ts                 # Real-time ticket management hook
│   │   └── useStaffRole.ts                    # RBAC helper evaluating `canAccess(module)`
│   ├── lib/
│   │   ├── admin-api.ts                       # Staff-scoped API client with RBAC headers
│   │   └── permissions.ts                     # Matrix of permissions for StaffRole
│   └── types/
│       └── index.ts                           # Full TypeScript interfaces for admin entities
├── Dockerfile
├── next.config.ts
├── postcss.config.mjs
├── package.json
└── tsconfig.json
```

---

## 5. NestJS Backend API (`apps/api`)

**Purpose:** Central application engine owning authentication, authorization, business logic, PostgreSQL database access via Prisma, PayHere payment processing, WHM/cPanel infrastructure provisioning, BullMQ background jobs, WebSocket live chat, and audit trails.

```
apps/api/
├── prisma/
│   ├── migrations/                            # Versioned SQL migrations generated by Prisma
│   │   ├── 20260903065352_init/
│   │   └── 20261028000000_complete_schema/
│   ├── schema.prisma                          # Complete relational schema (28 models)
│   └── seed.ts                                # Seeder: default plans, admin staff, demo servers
├── src/
│   ├── auth/                                  # Authentication & Token Management
│   │   ├── decorators/
│   │   │   ├── current-user.decorator.ts      # @CurrentUser() param decorator
│   │   │   ├── roles.decorator.ts             # @Roles(StaffRole.ADMINISTRATOR)
│   │   │   └── public.decorator.ts            # @Public() bypasses JWT guard
│   │   ├── dto/
│   │   │   ├── login.dto.ts                   # Email & password validation
│   │   │   ├── register.dto.ts                # Customer signup validation
│   │   │   ├── refresh-token.dto.ts           # Token renewal payload
│   │   │   └── staff-login.dto.ts             # Staff credentials & MFA code
│   │   ├── guards/
│   │   │   ├── jwt-auth.guard.ts              # Validates Bearer access token
│   │   │   ├── customer.guard.ts              # Ensures token realm is CUSTOMER
│   │   │   └── roles.guard.ts                 # Evaluates staff RBAC against endpoint
│   │   ├── strategies/
│   │   │   ├── jwt.strategy.ts                # Passport JWT extraction & verification
│   │   │   └── refresh-jwt.strategy.ts        # Passport Refresh token verification
│   │   ├── auth.controller.ts                 # Endpoints: /auth/login, /auth/register, /auth/refresh
│   │   ├── auth.module.ts
│   │   └── auth.service.ts                    # Password hashing, token generation, customer/staff lookup
│   ├── customers/                             # Customer Management Module
│   │   ├── dto/
│   │   │   ├── update-customer.dto.ts
│   │   │   └── update-billing-address.dto.ts
│   │   ├── customers.controller.ts            # Endpoints: /customers, /customer/profile
│   │   ├── customers.module.ts
│   │   └── customers.service.ts               # Profile updates, lockout toggles, SSH keys
│   ├── products/                              # Hosting Products & Packages Module
│   │   ├── dto/
│   │   │   ├── create-product.dto.ts
│   │   │   └── update-product.dto.ts
│   │   ├── products.controller.ts             # Endpoints: /products, /products/:id
│   │   ├── products.module.ts
│   │   └── products.service.ts                # Product queries, WHM package association
│   ├── orders/                                # Orders & Cart Module
│   │   ├── dto/
│   │   │   ├── create-order.dto.ts            # Selected plan, domain options, add-ons
│   │   │   └── order-query.dto.ts
│   │   ├── orders.controller.ts               # Endpoints: /orders, /orders/:id, /orders/:id/tracking
│   │   ├── orders.module.ts
│   │   └── orders.service.ts                  # Order creation, total calculation, state transitions
│   ├── billing/                               # Invoices, Subscriptions & Calculations Module
│   │   ├── dto/
│   │   │   ├── create-invoice.dto.ts
│   │   │   └── pay-invoice.dto.ts
│   │   ├── billing.controller.ts              # Endpoints: /invoices, /subscriptions
│   │   ├── billing.module.ts
│   │   └── billing.service.ts                 # Invoice generator, overdue detector, tax calculator
│   ├── payments/                              # PayHere Hosted Payment & Preapproval Module
│   │   ├── dto/
│   │   │   ├── initiate-payment.dto.ts
│   │   │   ├── payhere-ipn.dto.ts             # Webhook IPN payload from PayHere
│   │   │   └── refund-payment.dto.ts
│   │   ├── payments.controller.ts             # Endpoints: /checkout/payhere/initiate, /payments
│   │   ├── payments.module.ts
│   │   └── payments.service.ts                # MD5 hash generator, token storage, payment verification
│   ├── services/                              # Active Hosting Accounts Lifecycle Module
│   │   ├── dto/
│   │   │   ├── change-password.dto.ts
│   │   │   └── upgrade-service.dto.ts
│   │   ├── services.controller.ts             # Endpoints: /services, /services/:id/cpanel-sso
│   │   ├── services.module.ts
│   │   └── services.service.ts                # Lifecycle states (ACTIVE, SUSPENDED, TERMINATED)
│   ├── infrastructure/                        # Servers, Server Groups & Nodes Module
│   │   ├── dto/
│   │   │   ├── create-server.dto.ts
│   │   │   └── create-server-group.dto.ts
│   │   ├── infrastructure.controller.ts       # Endpoints: /infrastructure/servers, /server-groups
│   │   ├── infrastructure.module.ts
│   │   └── infrastructure.service.ts          # Capacity tracking, server selection algorithms
│   ├── provisioning/                          # Automation & WHM/cPanel Driver Engine
│   │   ├── drivers/
│   │   │   ├── provisioning-driver.interface.ts # Standard driver contract
│   │   │   ├── whm-cpanel.driver.ts           # WHM JSON-API / cPanel UAPI integration
│   │   │   └── mock.driver.ts                 # Safe local testing driver
│   │   ├── queues/
│   │   │   ├── provisioning.queue.ts          # BullMQ queue registration
│   │   │   └── provisioning.processor.ts      # Worker processing steps (create account, DNS, mail)
│   │   ├── dto/
│   │   │   └── retry-provisioning.dto.ts
│   │   ├── provisioning.controller.ts         # Endpoints: /provisioning/jobs, /jobs/:id/retry
│   │   ├── provisioning.module.ts
│   │   └── provisioning.service.ts            # Dispatches queue jobs, records step logs
│   ├── domains/                               # Domain Registration & WHOIS Lookup Module
│   │   ├── dto/
│   │   │   └── check-domain.dto.ts
│   │   ├── domains.controller.ts              # Endpoints: /domains/check, /customer/domains
│   │   ├── domains.module.ts
│   │   └── domains.service.ts                 # WHOIS lookup, DNS records management
│   ├── support/                               # Support Tickets Module
│   │   ├── dto/
│   │   │   ├── create-ticket.dto.ts
│   │   │   └── reply-ticket.dto.ts
│   │   ├── support.controller.ts              # Endpoints: /support/tickets, /tickets/:id/messages
│   │   ├── support.module.ts
│   │   └── support.service.ts                 # Department assignment, SLA tracking, message threading
│   ├── chat/                                  # Real-Time Live Chat Module (WebSockets)
│   │   ├── dto/
│   │   │   └── send-chat-message.dto.ts
│   │   ├── chat.gateway.ts                    # @WebSocketGateway({ namespace: '/chat' })
│   │   ├── chat.controller.ts                 # Endpoints: /chat/sessions
│   │   ├── chat.module.ts
│   │   └── chat.service.ts                    # Agent assignment, message broadcast, history
│   ├── staff/                                 # Staff & Internal RBAC Module
│   │   ├── dto/
│   │   │   ├── create-staff.dto.ts
│   │   │   └── update-staff.dto.ts
│   │   ├── staff.controller.ts                # Endpoints: /staff, /staff/:id
│   │   ├── staff.module.ts
│   │   └── staff.service.ts                   # Role assignments, staff activity monitoring
│   ├── notifications/                         # Email & System Notifications Module
│   │   ├── templates/
│   │   │   ├── invoice-created.hbs            # Handlebars email template
│   │   │   ├── service-activated.hbs
│   │   │   └── password-reset.hbs
│   │   ├── notifications.controller.ts        # Endpoints: /notifications, /notifications/broadcast
│   │   ├── notifications.module.ts
│   │   └── notifications.service.ts           # SMTP dispatch (Nodemailer), in-app notification logs
│   ├── audit/                                 # Centralized Audit Trail Module
│   │   ├── audit.interceptor.ts               # Automatically records mutations into AuditLog
│   │   ├── audit.controller.ts                # Endpoints: /audit-logs
│   │   ├── audit.module.ts
│   │   └── audit.service.ts                   # Query audit logs with actor and date filters
│   ├── reports/                               # Analytics & Executive Reports Module
│   │   ├── reports.controller.ts              # Endpoints: /reports/revenue, /reports/server-usage
│   │   ├── reports.module.ts
│   │   └── reports.service.ts                 # MRR aggregation, server density queries
│   ├── webhooks/                              # Inbound Webhook Handlers Module
│   │   ├── webhooks.controller.ts             # Endpoints: /webhooks/payhere, /webhooks/whm
│   │   ├── webhooks.module.ts
│   │   └── webhooks.service.ts                # PayHere signature verification, WHM event hooks
│   ├── common/                                # Shared Backend Utilities & Interceptors
│   │   ├── filters/
│   │   │   └── http-exception.filter.ts       # Enforces standardized JSON error envelope
│   │   ├── interceptors/
│   │   │   ├── transform.interceptor.ts       # Enforces standardized `{ success, data, meta }` envelope
│   │   │   └── logging.interceptor.ts         # Logs HTTP method, latency, status
│   │   ├── pipes/
│   │   │   └── validation.pipe.ts             # Global class-validator pipe with detailed errors
│   │   └── utils/
│   │       ├── crypto.util.ts                 # PayHere HMAC-MD5 & AES encryption helpers
│   │       └── slug.util.ts                   # URL slugification utility
│   ├── config/                                # Typed Environment Configuration
│   │   ├── configuration.ts                   # Loads and validates process.env via Joi
│   │   └── configuration.interface.ts
│   ├── prisma/                                # Prisma Database Service Module
│   │   ├── prisma.module.ts                   # Global PrismaModule
│   │   └── prisma.service.ts                  # PrismaClient wrapper with connection lifecycle hooks
│   ├── app.module.ts                          # Root NestJS application module
│   └── main.ts                                # Application bootstrap (CORS, Helmet, Global Pipes, Swagger)
├── test/                                      # End-to-end (E2E) testing suites
│   ├── auth.e2e-spec.ts
│   ├── checkout.e2e-spec.ts
│   └── provisioning.e2e-spec.ts
├── Dockerfile
├── nest-cli.json
├── package.json
└── tsconfig.json
```

---

## 6. Shared Workspace Packages (`packages/`)

To prevent code duplication, shared models, API response types, and configuration presets reside in the `packages/` directory:

```
packages/
├── shared-types/                              # Shared contracts consumed by all apps
│   ├── src/
│   │   ├── enums/
│   │   │   ├── service-status.enum.ts         # ACTIVE, SUSPENDED, TERMINATED, PENDING
│   │   │   ├── order-status.enum.ts           # PENDING, PAID, PROVISIONING, COMPLETED, CANCELLED
│   │   │   ├── invoice-status.enum.ts         # UNPAID, PAID, CANCELLED, REFUNDED
│   │   │   ├── staff-role.enum.ts             # ADMINISTRATOR, STAFF, SUPPORT_AGENT, BILLING_STAFF
│   │   │   ├── ticket-priority.enum.ts        # LOW, MEDIUM, HIGH, CRITICAL
│   │   │   └── server-type.enum.ts            # SHARED_HOSTING, VPS_NODE, DEDICATED
│   │   ├── api/
│   │   │   ├── response-envelope.interface.ts # Standard API success and error envelopes
│   │   │   └── pagination.interface.ts        # Page, limit, totalItems, totalPages
│   │   └── index.ts                           # Root package export
│   ├── package.json
│   └── tsconfig.json
├── ui/                                        # Shared React design system (optional)
│   ├── src/
│   │   ├── Button.tsx
│   │   ├── Badge.tsx
│   │   └── Modal.tsx
│   ├── package.json
│   └── tsconfig.json
├── eslint-config/                             # Reusable ESLint rules
│   ├── base.js
│   ├── next.js
│   └── package.json
└── typescript-config/                         # Shared tsconfig base files
    ├── base.json
    ├── nextjs.json
    └── package.json
```

---

## 7. PostgreSQL Database Schema Overview (`prisma/schema.prisma`)

The database architecture directly satisfies all 28 models specified in the master contract:

| Model | Purpose | Key Relations |
| :--- | :--- | :--- |
| `Customer` | Primary user identity & client profile | Orders, HostingServices, Invoices, Tickets, Sessions |
| `CustomerSession` | Active JWT refresh tokens & IP tracking | Belongs to `Customer` |
| `CustomerSSHKey` | Public SSH keys for server deployment | Belongs to `Customer` |
| `StaffMember` | Back-office operators with `StaffRole` | Assigned Tickets, Messages, AuditLogs |
| `HostingProduct` | Commercial hosting packages & WHM mappings | Belongs to `ServerGroup`, referenced in OrderItem |
| `HostingServer` | Physical/virtual nodes running WHM/cPanel | Belongs to `ServerGroup`, hosts `HostingService` |
| `ServerGroup` | Clustered fleet with allocation strategies | Has many `HostingServer`, has many `HostingProduct` |
| `Order` & `OrderItem` | Cart checkouts & line items | Belongs to `Customer`, produces `Invoice` |
| `HostingService` | Live provisioned cPanel hosting account | Belongs to `Customer`, `HostingServer`, `HostingProduct` |
| `Website` | Addon/subdomain websites under a service | Belongs to `HostingService` |
| `ProvisioningJob` | Queued automation task with retry counter | Linked to `Order`, `HostingService`, has `ProvisioningStep` |
| `ProvisioningStep` | Granular audit log of each driver command | Belongs to `ProvisioningJob` |
| `Invoice` & `InvoiceItem` | Financial billing document & line charges | Belongs to `Customer`, linked to `Order` |
| `PaymentTransaction` | Gateway transactions (PayHere tokens & IPN) | Linked to `Invoice`, references `PaymentMethod` |
| `PaymentMethod` | Tokenized saved credit card (PCI-DSS) | Belongs to `Customer` (zero raw PANs stored) |
| `Subscription` | Automated monthly/annual recurring contract | Belongs to `Customer`, linked to `HostingService` |
| `SupportTicket` | Customer assistance threads with SLA | Belongs to `Customer`, assigned to `StaffMember` |
| `TicketMessage` | Individual reply with attachment URLs | Belongs to `SupportTicket` |
| `LiveChatSession` | Real-time chat session | Belongs to `Customer`, assigned to `StaffMember` |
| `LiveChatMessage` | Real-time chat message | Belongs to `LiveChatSession` |
| `CustomerDomain` | Managed domain registrations & DNS | Belongs to `Customer` |
| `NotificationLog` | Record of sent transactional emails & alerts| Belongs to `Customer` |
| `AuditLog` | Immutable record of sensitive staff actions | Linked to `StaffMember` |
| `PlatformSetting` | Global system configurations & gateway keys | Key-value storage |

---

## 8. Development & Implementation Roadmap

Follow this sequence to migrate the older prototype UIs from `New folder` into the production monorepo:

### Phase 1: Shared Core & Database Foundation
1. Copy the complete schema from `New folder/prisma/schema.prisma` into `apps/api/prisma/schema.prisma`.
2. Run `pnpm --filter api exec prisma migrate dev --name init_full_schema` to update PostgreSQL.
3. Run `pnpm --filter api exec prisma db seed` with initial WHM plans and admin credentials.
4. Establish `packages/shared-types` with enums and DTO interfaces.

### Phase 2: Public Website & Checkout Flow (`apps/website`)
1. Implement the responsive marketing homepage layout in `apps/website/src/app/(marketing)/page.tsx`.
2. Port the interactive datacenter map (`World_map_blank_without_borders.svg`) into `DatacenterMap.tsx`.
3. Port the 8-step ordering wizard from `New folder/web-portal/src/pages/order/` into Next.js App Router (`apps/website/src/app/order/`).
4. Wire the `OrderContext.tsx` to handle cart selections and PayHere checkout initialization.
5. Complete the customer authentication pages (`/login` and `/register`).

### Phase 3: Customer Portal (`apps/customer-portal`)
1. Port the customer dashboard and metric cards from `New folder/customer-portal/src/components/dashboard/`.
2. Implement the slide-out `HostingManagementDrawer.tsx` with cPanel Single-Sign-On redirect.
3. Port the billing section (`/billing`) with invoice listings, payment methods, and PayHere preapproval card saving.
4. Integrate support tickets view and the real-time floating live chat widget.

### Phase 4: Admin Operations Portal (`apps/admin-portal`)
1. Port the 19 operational modules from `New folder/admin-portal/src/components/pages/` into Next.js route segments in `apps/admin-portal/src/app/(dashboard)/`.
2. Implement `AdminLayout.tsx`, `AdminNavDrawer.tsx`, and `AdminTopBar.tsx`.
3. Connect the `AdminDataContext.tsx` to live NestJS endpoints for servers, provisioning jobs, packages, and invoices.
4. Build the Provisioning Inspector drawer with real-time log streaming and one-click manual job retry.

### Phase 5: NestJS API & Provisioning Integration (`apps/api`)
1. Implement `payments.service.ts` with PayHere cryptographic hash calculation and IPN webhook listener.
2. Implement `whm-cpanel.driver.ts` using WHM JSON-API (`createacct`, `suspendacct`, `unsuspendacct`, `terminateacct`).
3. Connect the BullMQ provisioning queue to process orders asynchronously upon payment confirmation.
4. Set up the Socket.io live chat gateway in `chat.gateway.ts`.