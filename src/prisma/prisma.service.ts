import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  // Versi 5 otomatis membaca DATABASE_URL dari .env melalui schema.prisma
  async onModuleInit() {
    await this.$connect();
    console.log('✅ DATABASE CONNECTED SUCCESSFULLY (Prisma v5)');
  }
}