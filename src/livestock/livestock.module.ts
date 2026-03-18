// src/livestock/livestock.module.ts
import { Module } from '@nestjs/common';
import { LivestockService } from './livestock.service';
import { LivestockController } from './livestock.controller';
import { LivestockGateway } from './livestock.gateway';
import { LivestockProcessor } from './livestock.processor';
import { BullModule } from '@nestjs/bullmq';
import { PrismaModule } from '../prisma/prisma.module'; // WAJIB DITAMBAHKAN

@Module({
  imports: [
    PrismaModule, // WAJIB DITAMBAHKAN
    BullModule.registerQueue({
      name: 'vital-queue',
    }),
  ],
  controllers: [LivestockController],
  providers: [LivestockService, LivestockGateway, LivestockProcessor],
})
export class LivestockModule {}