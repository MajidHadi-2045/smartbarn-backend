import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';
import { PrismaModule } from '../prisma/prisma.module'; // WAJIB DITAMBAHKAN

@Module({
  imports: [PrismaModule], // WAJIB DITAMBAHKAN
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}