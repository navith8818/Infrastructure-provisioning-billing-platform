import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ServerGroupsController } from './server-groups.controller.js';
import { ServerGroupsService } from './server-groups.service.js';
import { ServerAllocationService } from './server-allocation.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [ServerGroupsController],
  providers: [ServerGroupsService, ServerAllocationService],
  exports: [ServerGroupsService, ServerAllocationService],
})
export class ServerGroupsModule {}