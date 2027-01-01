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
import { AdminBillingController } from './billing/admin-billing.controller.js';
import { AdminBillingService } from './billing/admin-billing.service.js';
import { MailModule } from '../mail/mail.module.js';
import { AdminInvoicesController } from './invoices/admin-invoices.controller.js';
import { AdminInvoicesService } from './invoices/admin-invoices.service.js';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    AdminAuthModule,
    HostingServersModule,
    MailModule,
  ],
  controllers: [
    AdminController,
    StaffManagementController,
    AdminCustomersController,
    AdminProductsController,
    AdminProductCategoriesController,
    AdminBillingController,
    AdminInvoicesController,
  ],
  providers: [
    AdminService,
    StaffManagementService,
    AdminCustomersService,
    AdminProductsService,
    AdminBillingService,
    AdminInvoicesService,
  ],
  exports: [
    AdminService,
    StaffManagementService,
    AdminCustomersService,
    AdminProductsService,
    AdminBillingService,
    AdminInvoicesService,
  ],
})
export class AdminModule {}