import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ProductType } from '@prisma/client';
import { CatalogService } from './catalog.service.js';
import { CheckDomainDto } from './dto/check-domain.dto.js';
import { Public } from '../authorization/decorators/public.decorator.js';

@Public()
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('products')
  async getProducts(@Query('type') type?: string) {
    let productType: ProductType | undefined;

    if (type !== undefined && type !== '') {
      const normalized = type.trim().toUpperCase();
      if (normalized !== ProductType.SHARED && normalized !== ProductType.VPS) {
        throw new BadRequestException('Invalid product type. Use SHARED or VPS.');
      }
      productType = normalized as ProductType;
    }

    return this.catalogService.getProducts(productType);
  }

  @Get('products/:slug')
  async getProduct(@Param('slug') slug: string) {
    return this.catalogService.getProductBySlug(slug);
  }

  @Post('domains/check')
  async checkDomain(@Body() dto: CheckDomainDto) {
    return this.catalogService.checkDomain(dto);
  }

  // API_CONTRACT.md Section 3.1: GET /catalog/addons/email-plans
  @Get('addons/email-plans')
  async getEmailPlans() {
    return this.catalogService.getEmailPlans();
  }
}