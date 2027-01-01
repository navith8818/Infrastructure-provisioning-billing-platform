import { Injectable, NotFoundException } from '@nestjs/common';
import { ProductType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CheckDomainDto, DomainType } from './dto/check-domain.dto.js';
import dns from 'dns/promises';

@Injectable()
export class CatalogService {
  constructor(private prisma: PrismaService) {}

    async getProducts(type?: ProductType) {
    const products = await this.prisma.hostingProduct.findMany({
      where: {
        status: 'PUBLISHED',
        published: true,
        visibility: 'PUBLIC',
        ...(type ? { type } : {}),
        OR: [{ categoryId: null }, { category: { isActive: true } }],
      },
      orderBy: [{ displayOrder: 'asc' }, { priceMonthlyLkr: 'asc' }],
    });

    return products.map((p) => ({
      id: p.slug,
      name: p.name,
      tagline: p.tagline,
      type: p.type,
      priceMonthlyLkr: Number(p.priceMonthlyLkr),
      priceRenewalUsd: Number(p.priceRenewalUsd),
      cpu: p.cpu,
      storage: p.storage,
      domainsAllowed: p.domainsAllowed,
      trial: p.trial,
      features: p.features,
      isPopular: p.isPopular,
      isAvailable: p.isAvailable,
    }));
  }

  async getProductBySlug(slug: string) {
    const cleanSlug = slug.trim().toLowerCase();
    const product = await this.prisma.hostingProduct.findFirst({
      where: {
        slug: cleanSlug,
        status: 'PUBLISHED',
        published: true,
        visibility: { in: ['PUBLIC', 'UNLISTED'] },
        OR: [{ categoryId: null }, { category: { isActive: true } }],
      },
    });
    if (!product) throw new NotFoundException(`Product ${cleanSlug} not found`);

    return {
      id: product.slug,
      name: product.name,
      tagline: product.tagline,
      type: product.type,
      priceMonthlyLkr: Number(product.priceMonthlyLkr),
      priceRenewalUsd: Number(product.priceRenewalUsd),
      cpu: product.cpu,
      storage: product.storage,
      domainsAllowed: product.domainsAllowed,
      trial: product.trial,
      features: product.features,
      isPopular: product.isPopular,
      isAvailable: product.isAvailable,
    };
  }

  async checkDomain(dto: CheckDomainDto) {
    const cleanDomain = dto.domain.trim().toLowerCase();
    const isRegistration = dto.type === DomainType.REGISTERED;
    let isPointerConfigured = false;
    const suggestedNameservers = ['ns1.serversalad.com', 'ns2.serversalad.com'];

    if (!isRegistration) {
      // Check existing authoritative NS records for external domain
      try {
        const nsRecords = await dns.resolveNs(cleanDomain);
        isPointerConfigured = nsRecords.some((ns) =>
          ns.toLowerCase().includes('serversalad.com'),
        );
      } catch {
        // DNS lookup failed or not yet propagated
        isPointerConfigured = false;
      }
    }

    return {
      domain: cleanDomain,
      type: dto.type,
      priceLkr: isRegistration ? 3850 : 0,
      status: 'valid',
      isPointerConfigured,
      suggestedNameservers,
    };
  }

  // API_CONTRACT.md Section 3.1: GET /catalog/addons/email-plans
  async getEmailPlans() {
    return [
      {
        id: 'spacemail-pro',
        name: 'Spacemail Pro',
        mailboxCount: 1,
        storageGb: 5,
        aliasesCount: 10,
        trialDays: 30,
        renewalPriceYearlyUsd: 11.76,
        priceLkr: 750,
      },
    ];
  }
}