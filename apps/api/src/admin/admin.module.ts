// apps/api/src/admin/admin.module.ts
import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { AdminAuthModule } from './auth/admin-auth.module.js';
import { HostingServersModule } from '../hosting-servers/hosting-servers.module.js';
import { StaffManagementController } from './staff/staff-management.controller.js';
import { StaffManagementService } from './staff/staff-management.service.js';
import { AdminCustomersController } from './customers/admin-customers.controller.js';
import { AdminCustomersService } from './customers/admin-customers.service.js';
import { AdminProductsController } from './products/admin-products.controller.js';
import { AdminProductCategoriesController } from './products/admin-product-categories.controller.js';
import { AdminProductsService } from './products/admin-products.service.js';

@Module({
  imports: [PrismaModule, AuthModule, AdminAuthModule, HostingServersModule],
  controllers: [
    AdminController,
    StaffManagementController,
    AdminCustomersController,
    AdminProductsController,
    AdminProductCategoriesController,
  ],
  providers: [
    AdminService,
    StaffManagementService,
    AdminCustomersService,
    AdminProductsService,
  ],
  exports: [
    AdminService,
    StaffManagementService,
    AdminCustomersService,
    AdminProductsService,
  ],
})
export class AdminModule {}