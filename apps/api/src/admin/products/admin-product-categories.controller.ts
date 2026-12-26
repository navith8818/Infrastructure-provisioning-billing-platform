import { Controller, Get } from '@nestjs/common';
import { PortalScope, Role } from '@prisma/client';
import { RequirePortal } from '../../authorization/decorators/portal.decorator.js';
import { Roles } from '../../authorization/decorators/roles.decorator.js';
import { RequirePermissions } from '../../authorization/decorators/permissions.decorator.js';
import { AdminProductsService } from './admin-products.service.js';

@Controller('admin/product-categories')
@RequirePortal(PortalScope.ADMIN_PORTAL)
@Roles(
  Role.ADMIN,
  Role.OPERATIONAL_STAFF,
  Role.SUPPORT_AGENT,
  Role.BILLING_STAFF,
)
export class AdminProductCategoriesController {
  constructor(private readonly productsService: AdminProductsService) {}

  @Get()
  @RequirePermissions('packages.read')
  async listCategories() {
    return this.productsService.listCategories();
  }
}