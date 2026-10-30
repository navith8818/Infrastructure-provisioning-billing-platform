-- CreateEnum
CREATE TYPE "ProductType" AS ENUM ('SHARED', 'VPS');

-- CreateTable
CREATE TABLE "HostingProduct" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tagline" TEXT NOT NULL,
    "type" "ProductType" NOT NULL DEFAULT 'SHARED',
    "priceMonthlyLkr" DECIMAL(10,2) NOT NULL,
    "priceRenewalUsd" DECIMAL(10,2) NOT NULL,
    "cpu" TEXT NOT NULL,
    "storage" TEXT NOT NULL,
    "domainsAllowed" INTEGER NOT NULL DEFAULT 1,
    "trial" BOOLEAN NOT NULL DEFAULT false,
    "features" TEXT[],
    "isPopular" BOOLEAN NOT NULL DEFAULT false,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "whmPackageName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HostingProduct_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HostingProduct_slug_key" ON "HostingProduct"("slug");

-- CreateIndex
CREATE INDEX "HostingProduct_slug_idx" ON "HostingProduct"("slug");

-- CreateIndex
CREATE INDEX "HostingProduct_published_idx" ON "HostingProduct"("published");
