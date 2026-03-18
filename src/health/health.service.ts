// src/health/health.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Redis } from 'ioredis';

@Injectable()
export class HealthService {
  private redis: Redis;

  constructor(private prisma: PrismaService) {
    this.redis = new Redis({ host: 'localhost', port: 6379 });
  }

  // ==========================================
  // 1. STATISTIK KESEHATAN (CACHE-ASIDE)
  // ==========================================
  async getHealthSummary() {
    const cacheKey = 'health:summary';

    const cachedData = await this.redis.get(cacheKey);
    if (cachedData) {
      return JSON.parse(cachedData);
    }

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [dalamPerawatan, sembuhBulanIni] = await Promise.all([
      this.prisma.health.count({
        where: { status: 'DALAM_PERAWATAN' },
      }),
      this.prisma.health.count({
        where: {
          status: 'SEMBUH',
          createdAt: { gte: startOfMonth },
        },
      }),
    ]);

    const result = { dalamPerawatan, sembuhBulanIni };
    await this.redis.set(cacheKey, JSON.stringify(result), 'EX', 600);

    return result;
  }

  // ==========================================
  // 2. RIWAYAT PEMERIKSAAN (DIRECT DATABASE)
  // ==========================================
  async findAllRecords() {
    return this.prisma.health.findMany({
      orderBy: { createdAt: 'desc' }, 
      include: {
        livestock: { 
          select: { zone: true }
        }
      }
    });
  }

  // ==========================================
  // 3. TAMBAH REKAM MEDIS & SINKRONISASI (TRANSACTION)
  // ==========================================
  async createRecord(data: any) {
    const livestockStatus = data.status === 'DALAM_PERAWATAN' ? 'SAKIT' : 'SEHAT';

    // Menggunakan Prisma Transaction agar 100% aman dari kegagalan parsial
    const [newRecord, updatedLivestock] = await this.prisma.$transaction([
      this.prisma.health.create({
        data: {
          cattleId: data.cattleId,
          diagnosa: data.diagnosa,
          penanganan: data.penanganan,
          pemeriksa: data.pemeriksa,
          status: data.status, 
        },
      }),
      this.prisma.livestock.update({
        where: { cattleId: data.cattleId },
        data: { status: livestockStatus },
      })
    ]);

    // Invalidasi Cache silang (Sangat bagus!)
    await this.redis.del('health:summary');
    await this.redis.del('dashboard:farm-summary');

    return newRecord;
  }

  // ==========================================
  // 4. UPDATE REKAM MEDIS & SINKRONISASI
  // ==========================================
  async updateRecord(id: number, data: any) {
    // Jika status ikut diubah, gunakan Transaction juga
    if (data.status) {
      const livestockStatus = data.status === 'DALAM_PERAWATAN' ? 'SAKIT' : 'SEHAT';
      
      const [updatedRecord, updatedLivestock] = await this.prisma.$transaction([
        this.prisma.health.update({
          where: { id },
          data,
        }),
        // Kita cari tahu sapi mana yang direkam medisnya lewat sub-query sederhana
        this.prisma.livestock.update({
          where: { cattleId: data.cattleId }, // Pastikan frontend mengirim cattleId saat update
          data: { status: livestockStatus },
        })
      ]);

      await this.redis.del('health:summary');
      await this.redis.del('dashboard:farm-summary');
      
      return updatedRecord;
    } else {
      // Jika cuma update teks diagnosa tanpa ubah status, update biasa saja
      const updatedRecord = await this.prisma.health.update({
        where: { id },
        data,
      });
      return updatedRecord;
    }
  }

  async removeRecord(id: number) {
    await this.prisma.health.delete({ where: { id } });
    await this.redis.del('health:summary');
    return { message: 'Rekam medis dihapus' };
  }
}