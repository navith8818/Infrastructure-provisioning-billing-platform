# Server Salad Cloud Services — Complete System API Contract (PCI-DSS & PayHere Hosted)

**Version:** `2.1.0`  
**Base URL (Local/Docker):** `http://localhost:4000`  
**Base URL (Production):** `https://api.serversalad.com/api/v1`  
**Database & ORM:** PostgreSQL with Prisma (`apps/api/prisma/schema.prisma`)  
**Payment Security Standard:** PCI-DSS Level 1 Hosted Fields & Tokens via PayHere SDK. **Zero raw card numbers, expiry dates, or CVVs** are ever processed by or stored in the React/Next.js frontends or NestJS backend.

---

## Table of Contents
1. [Global Architectural & Security Standards](#1-global-architectural--security-standards)
2. [Authentication & Session Endpoints (`/auth`)](#2-authentication--session-endpoints-auth)
3. [Storefront & Web Portal Endpoints](#3-storefront--web-portal-endpoints)
4. [Customer Portal Self-Service Endpoints](#4-customer-portal-self-service-endpoints)
5. [Admin Portal Infrastructure & Operations Endpoints](#5-admin-portal-infrastructure--operations-endpoints)
6. [Webhooks & Real-Time WebSocket Protocols](#6-webhooks--real-time-websocket-protocols)

---

## 1. Global Architectural & Security Standards

### 1.1 Authentication & Realm Isolation
The platform operates a dual-token JWT security model with separate role scopes:
- **Customer Realm (`CUSTOMER`):** Authenticates via customer credentials. Has tenant-level isolation (can only access resources where `userId == req.user.id`).
- **Staff / Admin Realm (`ADMIN`):** Authenticates administrative operators. Enforces granular Role-Based Access Control (`Role.ADMIN`):
  - `ADMIN`: Super-admin, unrestricted access across all endpoints.
  - `CUSTOMER`: Default role assigned upon registration.

#### Standard Request Headers
```http
Authorization: Bearer <jwt_access_token>
Content-Type: application/json
Accept: application/json
X-Client-Version: 2.0.0
X-Request-ID: <uuid_v4>
Idempotency-Key: <uuid_v4>   # Mandatory for state-mutating checkout, refunds, and retry operations
```

#### Dual-Token Storage Mechanism
| Token Type | Lifespan | Secret Variable | Storage Location | Accessible via JS? |
|---|---|---|---|---|
| **Access Token** | 15 minutes (`JWT_ACCESS_EXPIRES_IN`) | `JWT_ACCESS_SECRET` | In-memory React state | Yes (in memory only) |
| **Refresh Token** | 7 days (`JWT_REFRESH_EXPIRES_IN`) | `JWT_REFRESH_SECRET` | `HttpOnly` Secure Cookie (`refreshToken`) | **No** (XSS Protected) |

---

### 1.2 Rate Limiting & API Hardening
- **Global Throttling:** 60 requests / 60 seconds per IP (`ThrottlerModule`).
- **Login Endpoint:** Strict limit of 5 requests / 60 seconds.
- **Register Endpoint:** Strict limit of 3 requests / 60 seconds.
- **HTTP Security Headers:** Protected with `helmet`.
- **Sanitization:** Global `ValidationPipe` with `whitelist: true` and `forbidNonWhitelisted: true`.

---

### 1.3 Standard Response Envelopes

#### Success Envelope (`200 OK`, `201 Created`)
```json
{
  "success": true,
  "statusCode": 200,
  "timestamp": "2026-10-30T13:30:00.000Z",
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "totalItems": 142,
    "totalPages": 8
  }
}
```

#### Error Envelope (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`)
```json
{
  "message": "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character (@$!%*?&)",
  "error": "Bad Request",
  "statusCode": 400
}
```

---

## 2. Authentication & Session Endpoints (`/auth`)

### 2.1 Customer Registration `[LIVE / IMPLEMENTED]`
Creates a new customer account, hashes the password using `bcrypt` (12 rounds), stores the hashed refresh token in PostgreSQL, and dispatches the HTTP-only cookie.

- **Route:** `POST /auth/register`
- **Rate Limit:** 3 requests / min
- **Access:** Public
- **Request Body:**
```json
{
  "firstName": "Alex",
  "lastName": "Jayawardena",
  "email": "alex@domain.com",
  "password": "SecurePassword123!"
}
```
> *Note on Frontend Compatibility:* If sending `fullName` from legacy forms, the client wrapper parses it into `firstName` and `lastName` prior to calling this endpoint.

- **Validation Rules (`class-validator`):**
  - `email`: Must be a valid email format (`@IsEmail()`).
  - `password`: Min 8 chars, max 128 chars, must contain 1 uppercase, 1 lowercase, 1 digit, and 1 special character (`@$!%*?&`).
  - `firstName`: Min 2 chars, max 50 chars.
  - `lastName`: Min 2 chars, max 50 chars.

- **Response Headers:**
```http
Set-Cookie: refreshToken=<jwt_refresh_token>; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax
```
- **Response Body (`201 Created`):**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

---

### 2.2 Customer & Admin Login `[LIVE / IMPLEMENTED]`
Authenticates a user via email and password. Automatically supports both `CUSTOMER` and `ADMIN` roles.

- **Route:** `POST /auth/login`
- **Rate Limit:** 5 requests / min
- **Access:** Public
- **Request Body:**
```json
{
  "email": "alex@domain.com",
  "password": "SecurePassword123!"
}
```
- **Response Headers:**
```http
Set-Cookie: refreshToken=<jwt_refresh_token>; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax
```
- **Response Body (`200 OK`):**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```
- **Errors:**
  - `401 Unauthorized`: `"Invalid email or password"`
  - `429 Too Many Requests`: `"ThrottlerException: Too Many Requests"`

---

### 2.3 Token Rotation / Refresh `[LIVE / IMPLEMENTED]`
Rotates both the access token and the refresh token. Validates the provided refresh token against the hashed token stored in the database.

- **Route:** `POST /auth/refresh`
- **Access:** Public (Requires `refreshToken` Cookie)
- **Request Headers:**
```http
Cookie: refreshToken=<jwt_refresh_token>
```
- **Response Headers:**
```http
Set-Cookie: refreshToken=<new_jwt_refresh_token>; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax
```
- **Response Body (`200 OK`):**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```
- **Errors:**
  - `401 Unauthorized`: `"No refresh token provided"`
  - `403 Forbidden`: `"Invalid or expired refresh token"` / `"Access denied"`

---

### 2.4 User Logout `[LIVE / IMPLEMENTED]`
Invalidates the stored refresh token hash in PostgreSQL (sets `refreshToken = null`) and clears the client browser cookie.

- **Route:** `POST /auth/logout`
- **Access:** Authenticated (or provides valid `refreshToken` cookie)
- **Request Headers:**
```http
Cookie: refreshToken=<jwt_refresh_token>
```
- **Response Headers:**
```http
Set-Cookie: refreshToken=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax
```
- **Response Body (`200 OK`):**
```json
{
  "message": "Logged out successfully"
}
```

---

### 2.5 Current User Profile `[LIVE / IMPLEMENTED]`
Retrieves profile metadata for the authenticated caller. Never exposes password hashes or refresh token secrets.

- **Route:** `GET /auth/me`
- **Access:** Bearer Token (`CUSTOMER` or `ADMIN`)
- **Request Headers:**
```http
Authorization: Bearer <jwt_access_token>
```
- **Response Body (`200 OK`):**
```json
{
  "id": "785df5d6-7b0b-43c2-8d55-9cc92e677dad",
  "email": "alex@domain.com",
  "firstName": "Alex",
  "lastName": "Jayawardena",
  "role": "CUSTOMER",
  "createdAt": "2026-10-29T18:30:00.000Z"
}
```
- **Errors:**
  - `401 Unauthorized`: `"No access token provided"` or `"Invalid or expired access token"`

---

### 2.6 Social & Password Reset Endpoints `[PLANNED]`

#### `POST /auth/google`
Authenticates or registers a customer via Google OAuth Single Sign-On ID Token.
- **Request Body:** `{ "idToken": "eyJhbGciOiJSUzI1NiIs..." }`

#### `POST /auth/forgot-password`
Triggers a password reset token sent via email.
- **Request Body:** `{ "email": "alex@domain.com" }`
- **Response (`200 OK`):** `{ "success": true, "message": "Password reset instructions sent." }`

---

## 3. Storefront & Web Portal Endpoints

### 3.1 Storefront Catalog & Add-Ons `[PLANNED]`

#### `GET /catalog/products`
Retrieves all publicly available hosting packages.
- **Response (`200 OK`):**
```json
{
  "success": true,
  "data": [
    {
      "id": "starter-plan-uuid",
      "name": "Starter Cloud",
      "tagline": "Essential",
      "type": "SHARED",
      "monthlyPrice": 9.99,
      "diskLimitMb": 10240,
      "bwLimitMb": 102400,
      "whmPackage": "starter_package"
    }
  ]
}
```

#### `GET /catalog/addons/email-plans`
Retrieves Spacemail email add-on plans.

#### `POST /catalog/domains/check`
Validates domain syntax, resolves WHOIS/DNS availability, or verifies pointer status.
- **Request Body:** `{ "domain": "example.com", "type": "external" }`

#### `POST /checkout/promo/validate`
Validates coupon codes (`SALAD50`, `LAUNCH2026`).

---

### 3.2 PayHere Hosted Checkout & Provisioning `[PLANNED]`

#### `POST /checkout/order`
Creates the Order and unpaid Invoice in PostgreSQL.
- **Header:** `Idempotency-Key: <uuid_v4>`
- **Request Body:**
```json
{
  "planId": "starter-plan-uuid",
  "setupMode": "new",
  "domain": "mywebsite.com",
  "promoCode": "SALAD50"
}
```

#### `POST /checkout/payhere/initiate`
Generates PayHere Hosted SDK parameters and HMAC-MD5 security hash.
- **Request Body:** `{ "orderId": "ord_9204" }`
- **Response (`200 OK`):**
```json
{
  "sandbox": true,
  "merchant_id": "1224890",
  "order_id": "ORD-9204",
  "amount": "458.00",
  "currency": "LKR",
  "hash": "D98A7B6C4F3E2D1A0B9C8E7F6A5B4C3D"
}
```

#### `GET /orders/:id/tracking`
Polls the 6 real-time provisioning steps.

---

## 4. Customer Portal Self-Service Endpoints
### 4.1 Hosting Service Management `[LIVE / IMPLEMENTED]`

#### `GET /customer/hosting/overview` `[LIVE / IMPLEMENTED]`
Retrieves unified cloud hosting telemetry, server specifications, storage/bandwidth quotas, renewal schedule, and connected domains for the authenticated customer.

- **Route:** `GET /customer/hosting/overview`
- **Access:** `CUSTOMER` (Bearer JWT)
- **Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "plan": {
      "id": "srv_785df5d6",
      "name": "WEB HOSTING ESSENTIAL",
      "tier": "Essential SSD NVMe",
      "status": "ACTIVE",
      "primaryDomain": "freshkitchen.io",
      "serverHost": "cp1.serversalad.com",
      "serverIp": "198.51.100.42",
      "controlPanelPort": 8083,
      "hestiaUsername": "usr_salad_84",
      "renewalDate": "2026-11-15T00:00:00.000Z",
      "renewalPrice": 9.99,
      "billingCycle": "monthly",
      "autoRenew": true,
      "storageUsedGb": 8.4,
      "storageTotalGb": 25.0,
      "bandwidthUsedGb": 42.6,
      "bandwidthTotalGb": 500.0,
      "domainCount": 2,
      "domainLimit": 5,
      "websiteCount": 2,
      "inodesUsed": 68420,
      "inodesTotal": 250000,
      "phpVersion": "8.3",
      "availablePhpVersions": ["8.1", "8.2", "8.3", "8.4"],
      "webServer": "Nginx + PHP-FPM",
      "sslActive": true,
      "dnsNameservers": ["ns1.serversalad.com", "ns2.serversalad.com"]
    },
    "websites": [
      {
        "id": "web_01",
        "domain": "freshkitchen.io",
        "status": "ACTIVE",
        "isPrimary": true,
        "sslActive": true,
        "appType": "WordPress",
        "appVersion": "6.9",
        "phpVersion": "8.3",
        "clusterNode": "cp1.serversalad.com",
        "storageUsedMb": 3300,
        "databaseCount": 1,
        "emailCount": 2,
        "createdAt": "2025-12-23T11:53:00.000Z"
      },
      {
        "id": "web_02",
        "domain": "craftsalad.dev",
        "status": "ACTIVE",
        "isPrimary": false,
        "sslActive": true,
        "appType": "PHP/Static",
        "appVersion": "(Nginx FastCGI)",
        "phpVersion": "8.3",
        "clusterNode": "cp1.serversalad.com",
        "storageUsedMb": 1200,
        "databaseCount": 1,
        "emailCount": 0,
        "createdAt": "2026-01-13T16:15:00.000Z"
      }
    ]
  }
}
```
### 4.1 Hosting Service Management `[PLANNED]`

#### `GET /customer/hosting/plans`
Lists all hosting plans owned by the authenticated customer.

#### `GET /customer/hosting/plans/:id`
Retrieves real-time hosting plan status, quotas, and cPanel details.

#### `POST /customer/hosting/plans/:id/sso-session`
Generates a one-time single sign-on redirect URL into cPanel/WHM.

#### `PATCH /customer/hosting/plans/:id/auto-renew`
Toggles subscription auto-renewal.

---

### 4.2 Websites & Billing `[PLANNED]`

#### `GET /customer/billing/invoices`
Lists customer invoices with pagination.

#### `GET /customer/billing/payment-methods`
Lists saved tokenized cards (Masked only: zero raw PAN/CVV).

#### `POST /customer/billing/payhere/preapprove`
Generates PayHere Preapproval authorization hash to open PayHere's hosted card tokenization modal.

### 4.3 Customer Billing & Financial Hub (`/customer/billing`)

#### `GET /customer/billing/summary`
Returns high-level financial metrics and active subscription indicators.
- **Access:** `CUSTOMER` (Bearer JWT)
- **Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "currentPlanName": "Web Hosting Essential",
    "currentPlanPrice": 458.00,
    "billingCycle": "monthly",
    "nextBillingDate": "2026-11-15T00:00:00.000Z",
    "autoRenew": true,
    "creditBalance": 25.00,
    "totalOutstanding": 0.00,
    "activeSubscriptionsCount": 1
  }
}
```

#### `GET /customer/billing/invoices`
Lists customer invoices with status filters (`all`, `unpaid`, `paid`, `overdue`, `cancelled`).
- **Access:** `CUSTOMER` (Strict row-level isolation: `customerId === req.user.id`)

#### `GET /customer/billing/invoices/:id/pdf`
Streams the binary PDF invoice (`Content-Type: application/pdf`).

#### `POST /customer/billing/invoices/:id/pay`
Settles an unpaid invoice using vaulted tokens or account credit.
- **Headers:** `Idempotency-Key: <uuid_v4>`
- **Request Body:** `{ "paymentMethodId": "pm_01" }` or `{ "useCreditBalance": true }`

#### `GET /customer/billing/payment-methods`
Returns tokenized credit cards (Masked only: zero raw PAN/CVV).

#### `POST /customer/billing/payhere/preapprove`
Generates PayHere Preapproval HMAC-MD5 security hash to tokenize a new card.

#### `DELETE /customer/billing/payment-methods/:id`
Deletes a saved card token vault entry.

#### `GET /customer/billing/subscriptions`
Lists active recurring hosting subscriptions with auto-renewal status.

#### `PATCH /customer/billing/subscriptions/:id/auto-renew`
Toggles automatic renewal (`{ "autoRenew": boolean }`).

#### `GET /customer/billing/transactions`
Lists payment transaction logs and gateway settlement references.

#### `POST /customer/billing/transactions/:id/refund`
Submits an authorized customer refund request.

#### `GET /customer/billing/address` & `PUT /customer/billing/address`
Retrieves and updates legal tax & company billing entity address.

#### `POST /customer/billing/redeem-promo`
Redeems an account credit voucher code (`{ "code": "WELCOME25" }`).

## 5. Admin Portal Infrastructure & Operations Endpoints

### 5.1 Infrastructure: Servers & Hypervisors (`/admin/servers`) `[PLANNED]`

#### `GET /admin/servers`
Lists all hosting nodes (WHM/cPanel and Proxmox KVM).
- **Access:** `ADMIN`

#### `POST /admin/servers`
Registers a new hypervisor or hosting server node.

#### `POST /admin/servers/:id/test-connection`
Executes socket ping handshake to verify API connectivity.

---

### 5.2 Products, Customers & Services `[PLANNED]`

#### `GET /admin/products`
#### `POST /admin/products`
#### `GET /admin/customers`
#### `GET /admin/customers/:id`
#### `GET /admin/services`
#### `POST /admin/services/:id/suspend`
#### `POST /admin/services/:id/unsuspend`
#### `POST /admin/services/:id/terminate`

---

## 6. Webhooks & Real-Time WebSocket Protocols

### 6.1 PayHere Payment Gateway Webhook (`/webhooks/payhere`) `[PLANNED]`
Handles both checkout payment settlements and customer preapproval tokenization.
- **Access:** Public (Signature Verified)
- **Signature Verification:**
  `md5sig = strtoupper(md5(merchant_id + order_id + payhere_amount + payhere_currency + status_code + strtoupper(md5(merchant_secret))))`

---

### 6.2 Real-Time WebSocket Protocols (`wss://api.serversalad.com/ws`) `[PLANNED]`
- **Live Support Chat:** `/ws/live-chat`
- **Provisioning Real-Time Timeline:** `/ws/provisioning`