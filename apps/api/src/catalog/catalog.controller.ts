import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { CatalogService } from './catalog.service.js';
import { CheckDomainDto } from './dto/check-domain.dto.js';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('products')
  async getProducts() {
    return this.catalogService.getProducts();
  }

  @Get('products/:slug')
  async getProduct(@Param('slug') slug: string) {
    return this.catalogService.getProductBySlug(slug);
  }

  // API_CONTRACT.md Section 3.1: POST /catalog/domains/check
  @Post('domains/check')
  async checkDomain(@Body() dto: CheckDomainDto) {
    return this.catalogService.checkDomain(dto);
  }
}