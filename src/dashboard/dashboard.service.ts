import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Redis } from 'ioredis';

@Injectable()
export class DashboardService {
  private redis: Redis;

  constructor(private prisma: PrismaService) {
    // Membaca dari .env, dengan fallback ke localhost jika .env tidak ditemukan
    this.redis = new Redis({ 
      host: process.env.REDIS_HOST || 'localhost', 
      port: parseInt(process.env.REDIS_PORT || '6379', 10) 
    });
  }

  /**
   * KELOMPOK 1: CACHE-ASIDE
   * Mengambil data untuk 4 Card paling atas di Dashboard Utama
   */
  async getFarmSummary() {
    const cacheKey = 'dashboard:farm-summary';

    // 1. CEK CACHE REDIS
    const cachedData = await this.redis.get(cacheKey);
    if (cachedData) {
      return JSON.parse(cachedData); // Langsung kirim ke Frontend jika ada
    }

    // 2. JIKA KOSONG, HITUNG DARI POSTGRESQL (Query paralel agar cepat)
    const [total, sehat, sakit, hamil] = await Promise.all([
      this.prisma.livestock.count(),
      this.prisma.livestock.count({ where: { status: 'SEHAT' } }),
      this.prisma.livestock.count({ where: { status: 'SAKIT' } }),
      this.prisma.livestock.count({ where: { status: 'HAMIL' } }),
    ]);

    const result = { total, sehat, sakit, hamil };

    // 3. SIMPAN KE CACHE (Kadaluarsa dalam 5 menit / 300 detik)
    await this.redis.set(cacheKey, JSON.stringify(result), 'EX', 300);

    return result;
  }
}