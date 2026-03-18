// src/feed/feed.module.ts
import { Module } from '@nestjs/common';
import { FeedService } from './feed.service';
import { FeedController } from './feed.controller';
import { PrismaModule } from '../prisma/prisma.module'; // WAJIB DITAMBAHKAN

@Module({
  imports: [PrismaModule], // WAJIB DITAMBAHKAN
  controllers: [FeedController],
  providers: [FeedService],
})
export class FeedModule {}