/*
  Warnings:

  - The `status` column on the `HostingServer` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - You are about to drop the column `userId` on the `Invoice` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[invoiceNumber]` on the table `Invoice` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `customerId` to the `Invoice` table without a default value. This is not possible if the table is not empty.
  - Added the required column `invoiceNumber` to the `Invoice` table without a default value. This is not possible if the table is not empty.
  - Added the required column `outstandingBalance` to the `Invoice` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'SUCCESSFUL', 'FAILED', 'REFUND_PENDING', 'REFUNDED');

-- CreateEnum
CREATE TYPE "ProviderType" AS ENUM ('HESTIA', 'WHM', 'CPANEL', 'PROXMOX', 'OTHER');

-- CreateEnum
CREATE TYPE "ServerType" AS ENUM ('SHARED_HOSTING', 'VPS', 'DEDICATED', 'CLOUD');

-- CreateEnum
CREATE TYPE "ServerStatus" AS ENUM ('ACTIVE', 'MAINTENANCE', 'DISABLED', 'OFFLINE');

-- CreateEnum
CREATE TYPE "ConnectionStatus" AS ENUM ('CONNECTED', 'FAILED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "HealthStatus" AS ENUM ('HEALTHY', 'WARNING', 'CRITICAL', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "SyncOperation" AS ENUM ('CONNECTION_TEST', 'HEALTH_CHECK', 'ACCOUNT_SYNC', 'DOMAIN_SYNC', 'METRIC_COLLECTION');

-- CreateEnum
CREATE TYPE "SyncStatus" AS ENUM ('SUCCESS', 'FAILED');

-- AlterEnum
ALTER TYPE "InvoiceStatus" ADD VALUE 'OVERDUE';

-- DropForeignKey
ALTER TABLE "Invoice" DROP CONSTRAINT "Invoice_userId_fkey";

-- AlterTable
ALTER TABLE "HostingServer" ADD COLUMN     "apiEndpoint" TEXT,
ADD COLUMN     "bandwidthLimitGB" DOUBLE PRECISION,
ADD COLUMN     "connectionStatus" "ConnectionStatus" NOT NULL DEFAULT 'UNKNOWN',
ADD COLUMN     "cpuCores" INTEGER,
ADD COLUMN     "decommissionedAt" TIMESTAMP(3),
ADD COLUMN     "description" TEXT,
ADD COLUMN     "healthStatus" "HealthStatus" NOT NULL DEFAULT 'UNKNOWN',
ADD COLUMN     "lastConnectionTestAt" TIMESTAMP(3),
ADD COLUMN     "lastHealthCheckAt" TIMESTAMP(3),
ADD COLUMN     "location" TEXT,
ADD COLUMN     "maxHostingAccounts" INTEGER DEFAULT 250,
ADD COLUMN     "operatingSystem" TEXT,
ADD COLUMN     "panelUrl" TEXT,
ADD COLUMN     "panelVersion" TEXT,
ADD COLUMN     "providerType" "ProviderType" NOT NULL DEFAULT 'HESTIA',
ADD COLUMN     "serverType" "ServerType" NOT NULL DEFAULT 'SHARED_HOSTING',
ADD COLUMN     "totalDiskGB" DOUBLE PRECISION,
ADD COLUMN     "totalMemoryGB" DOUBLE PRECISION,
DROP COLUMN "status",
ADD COLUMN     "status" "ServerStatus" NOT NULL DEFAULT 'ACTIVE',
ALTER COLUMN "allocationEnabled" SET DEFAULT false;

-- Safe AlterTable for Invoice with existing data:
-- 1. Add new columns as nullable or with temporary defaults
ALTER TABLE "Invoice" 
  ADD COLUMN IF NOT EXISTS "customerId" TEXT,
  ADD COLUMN IF NOT EXISTS "invoiceNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "outstandingBalance" DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS "paidAmount" DECIMAL(10,2) NOT NULL DEFAULT 0.00;

-- 2. Backfill customerId from the existing userId column
UPDATE "Invoice" SET "customerId" = "userId" WHERE "customerId" IS NULL;

-- 3. Backfill invoiceNumber for existing rows (using id as temporary number)
UPDATE "Invoice" SET "invoiceNumber" = 'INV-' || "id" WHERE "invoiceNumber" IS NULL;

-- 4. Backfill outstandingBalance from the amount column
UPDATE "Invoice" SET "outstandingBalance" = "amount" WHERE "outstandingBalance" IS NULL;

-- 5. Now enforce NOT NULL constraints
ALTER TABLE "Invoice" 
  ALTER COLUMN "customerId" SET NOT NULL,
  ALTER COLUMN "invoiceNumber" SET NOT NULL,
  ALTER COLUMN "outstandingBalance" SET NOT NULL;

-- 6. Drop the old userId column
ALTER TABLE "Invoice" DROP COLUMN IF EXISTS "userId";

-- CreateTable
CREATE TABLE "PaymentMethod" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'PAYHERE',
    "brand" TEXT NOT NULL,
    "last4" TEXT NOT NULL,
    "expMonth" INTEGER NOT NULL,
    "expYear" INTEGER NOT NULL,
    "cardholderName" TEXT NOT NULL,
    "customerToken" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentMethod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentTransaction" (
    "id" TEXT NOT NULL,
    "transactionRef" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'PAYHERE',
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" "PaymentStatus" NOT NULL DEFAULT 'SUCCESSFUL',
    "gatewayPaymentId" TEXT,
    "refundedAmount" DECIMAL(10,2),
    "refundReason" TEXT,
    "refundedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HostingServerCredential" (
    "id" TEXT NOT NULL,
    "hostingServerId" TEXT NOT NULL,
    "apiAccessKeyEncrypted" TEXT NOT NULL,
    "apiSecretEncrypted" TEXT NOT NULL,
    "encryptionKeyVersion" TEXT NOT NULL DEFAULT 'v1',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HostingServerCredential_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HostingServerMetric" (
    "id" TEXT NOT NULL,
    "hostingServerId" TEXT NOT NULL,
    "cpuUsagePercent" DOUBLE PRECISION,
    "memoryUsagePercent" DOUBLE PRECISION,
    "diskUsagePercent" DOUBLE PRECISION,
    "usedMemoryGB" DOUBLE PRECISION,
    "usedDiskGB" DOUBLE PRECISION,
    "uptimeSeconds" BIGINT,
    "activeHostingAccounts" INTEGER,
    "activeWebDomains" INTEGER,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HostingServerMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HostingServerSyncLog" (
    "id" TEXT NOT NULL,
    "hostingServerId" TEXT NOT NULL,
    "operation" "SyncOperation" NOT NULL,
    "status" "SyncStatus" NOT NULL,
    "message" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HostingServerSyncLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentMethod_customerId_idx" ON "PaymentMethod"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentTransaction_transactionRef_key" ON "PaymentTransaction"("transactionRef");

-- CreateIndex
CREATE INDEX "PaymentTransaction_customerId_idx" ON "PaymentTransaction"("customerId");

-- CreateIndex
CREATE INDEX "PaymentTransaction_invoiceId_idx" ON "PaymentTransaction"("invoiceId");

-- CreateIndex
CREATE INDEX "PaymentTransaction_status_idx" ON "PaymentTransaction"("status");

-- CreateIndex
CREATE UNIQUE INDEX "HostingServerCredential_hostingServerId_key" ON "HostingServerCredential"("hostingServerId");

-- CreateIndex
CREATE INDEX "HostingServerCredential_hostingServerId_idx" ON "HostingServerCredential"("hostingServerId");

-- CreateIndex
CREATE INDEX "HostingServerMetric_hostingServerId_idx" ON "HostingServerMetric"("hostingServerId");

-- CreateIndex
CREATE INDEX "HostingServerMetric_recordedAt_idx" ON "HostingServerMetric"("recordedAt");

-- CreateIndex
CREATE INDEX "HostingServerMetric_hostingServerId_recordedAt_idx" ON "HostingServerMetric"("hostingServerId", "recordedAt");

-- CreateIndex
CREATE INDEX "HostingServerSyncLog_hostingServerId_idx" ON "HostingServerSyncLog"("hostingServerId");

-- CreateIndex
CREATE INDEX "HostingServerSyncLog_startedAt_idx" ON "HostingServerSyncLog"("startedAt");

-- CreateIndex
CREATE INDEX "HostingServer_status_idx" ON "HostingServer"("status");

-- CreateIndex
CREATE INDEX "HostingServer_providerType_idx" ON "HostingServer"("providerType");

-- CreateIndex
CREATE INDEX "HostingServer_healthStatus_idx" ON "HostingServer"("healthStatus");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_invoiceNumber_key" ON "Invoice"("invoiceNumber");

-- CreateIndex
CREATE INDEX "Invoice_customerId_idx" ON "Invoice"("customerId");

-- CreateIndex
CREATE INDEX "Invoice_status_idx" ON "Invoice"("status");

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HostingServerCredential" ADD CONSTRAINT "HostingServerCredential_hostingServerId_fkey" FOREIGN KEY ("hostingServerId") REFERENCES "HostingServer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HostingServerMetric" ADD CONSTRAINT "HostingServerMetric_hostingServerId_fkey" FOREIGN KEY ("hostingServerId") REFERENCES "HostingServer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HostingServerSyncLog" ADD CONSTRAINT "HostingServerSyncLog_hostingServerId_fkey" FOREIGN KEY ("hostingServerId") REFERENCES "HostingServer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
