import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { PortalScope, Role } from '@prisma/client';
import { RequirePortal } from '../../authorization/decorators/portal.decorator.js';
import { Roles } from '../../authorization/decorators/roles.decorator.js';
import { RequirePermissions } from '../../authorization/decorators/permissions.decorator.js';
import { CurrentUser } from '../../authorization/decorators/current-user.decorator.js';
import type { AuthContext } from '../../authorization/auth-context.interface.js';
import { AdminProductsService } from './admin-products.service.js';
import {
  CreateProductDto,
  ListProductsQueryDto,
  ReorderProductsDto,
  ToggleAvailabilityDto,
  UpdateProductDto,
} from './dto/admin-products.dto.js';

@Controller('admin/products')
@RequirePortal(PortalScope.ADMIN_PORTAL)
@Roles(
  Role.ADMIN,
  Role.OPERATIONAL_STAFF,
  Role.SUPPORT_AGENT,
  Role.BILLING_STAFF,
)
export class AdminProductsController {
  constructor(private readonly productsService: AdminProductsService) {}

  @Get()
  @RequirePermissions('packages.read')
  async listProducts(@Query() query: ListProductsQueryDto) {
    return this.productsService.listProducts(query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('packages.manage')
  async createProduct(
    @Body() dto: CreateProductDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.productsService.createProduct(dto, actor);
  }

  // Keep BEFORE :id routes so "reorder" is not mistaken for a product ID
  @Patch('reorder')
  @RequirePermissions('packages.manage')
  async reorderProducts(
    @Body() dto: ReorderProductsDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.productsService.reorderProducts(dto, actor);
  }

  @Get(':id')
  @RequirePermissions('packages.read')
  async getProductById(@Param('id') id: string) {
    return this.productsService.getProductById(id);
  }

  @Patch(':id')
  @RequirePermissions('packages.manage')
  async updateProduct(
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.productsService.updateProduct(id, dto, actor);
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('packages.manage')
  async publishProduct(
    @Param('id') id: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.productsService.publishProduct(id, actor);
  }

  @Post(':id/unpublish')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('packages.manage')
  async unpublishProduct(
    @Param('id') id: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.productsService.unpublishProduct(id, actor);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('packages.manage')
  async archiveProduct(
    @Param('id') id: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.productsService.archiveProduct(id, actor);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('packages.manage')
  async restoreProduct(
    @Param('id') id: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.productsService.restoreProduct(id, actor);
  }

  @Patch(':id/availability')
  @RequirePermissions('packages.manage')
  async toggleAvailability(
    @Param('id') id: string,
    @Body() dto: ToggleAvailabilityDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.productsService.toggleAvailability(id, dto, actor);
  }

  @Post(':id/duplicate')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('packages.manage')
  async duplicateProduct(
    @Param('id') id: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.productsService.duplicateProduct(id, actor);
  }

  @Delete(':id')
  @RequirePermissions('packages.manage')
  async deleteProduct(
    @Param('id') id: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.productsService.deleteProduct(id, actor);
  }
}