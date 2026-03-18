import { Module } from '@nestjs/common';
import { HealthService } from './health.service';
import { HealthController } from './health.controller';
import { PrismaModule } from '../prisma/prisma.module'; // WAJIB DITAMBAHKAN

@Module({
  imports: [PrismaModule], // WAJIB DITAMBAHKAN
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}