// src/livestock/livestock.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Redis } from 'ioredis';

@Injectable()
export class LivestockService {
  private redis: Redis;

  constructor(private prisma: PrismaService) {
    this.redis = new Redis({ host: 'localhost', port: 6379 });
  }

  /**
   * 1. STATISTIK DASHBOARD (Cache-Aside Diaktifkan!)
   */
  async getDashboardStats(zone: string) {
    const cacheKey = `livestock:stats:${zone}`;

    // A. Cek Cache Redis (Super Cepat)
    const cachedData = await this.redis.get(cacheKey);
    if (cachedData) {
      return JSON.parse(cachedData);
    }

    // B. Hitung agregat dari PostgreSQL jika cache kosong
    const stats = await this.prisma.livestock.groupBy({
      by: ['status'],
      where: { zone: zone },
      _count: { _all: true },
    });

    const result = {
      total: stats.reduce((acc, curr) => acc + curr._count._all, 0),
      sehat: stats.find((s) => s.status === 'SEHAT')?._count._all || 0,
      sakit: stats.find((s) => s.status === 'SAKIT')?._count._all || 0,
      hamil: stats.find((s) => s.status === 'HAMIL')?._count._all || 0,
    };

    // C. Simpan ke Redis selama 5 menit (300 detik)
    await this.redis.set(cacheKey, JSON.stringify(result), 'EX', 300);

    return result;
  }

  /**
   * 2. TAMPILKAN DAFTAR SAPI BERDASARKAN ZONA
   */
  async findAllByZone(zone: string) {
    return this.prisma.livestock.findMany({
      where: { zone: zone },
      orderBy: { createdAt: 'desc' },
      select: { 
        id: true,
        cattleId: true,
        status: true,
        zone: true,
        gender: true,
        birthDate: true,
        currentWeight: true, 
        vitals: {
           orderBy: { timestamp: 'desc' },
           take: 1, 
           select: { bodyTemperature: true }
        }
      }
    });
  }

  /**
   * 3. TAMBAH SAPI BARU
   */
  async create(data: any) {
    const newLivestock = await this.prisma.livestock.create({
      data: {
        cattleId: data.rfid || data.cattleId,
        breed: data.breed,
        gender: data.gender,
        birthDate: data.birthDate ? new Date(data.birthDate) : null,
        initialWeight: parseFloat(data.initialWeight || data.weight || 0),
        zone: data.zone || 'ZONA_1',
        status: data.status || 'SEHAT',
      },
    });

    // Invalidasi cache agar dashboard langsung update
    await this.redis.del(`livestock:stats:${newLivestock.zone}`);
    await this.redis.del('dashboard:farm-summary');

    return newLivestock;
  }

  /**
   * 4. TAMPILKAN SEMUA SAPI (GLOBAL)
   */
  async findAll() {
    return this.prisma.livestock.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        vitals: {
          orderBy: { timestamp: 'desc' },
          take: 1, 
          select: { bodyTemperature: true }
        }
      }
    });
  }

  /**
   * 5. LIHAT DETAIL 1 SAPI & HISTORI KESEHATAN (Untuk Modal EKG)
   */
  async findOne(id: number) {
    return this.prisma.livestock.findUnique({
      where: { id },
      include: {
        vitals: {
          orderBy: { timestamp: 'desc' },
          take: 20, 
        },
        healthRecords: {
          orderBy: { createdAt: 'desc' }
        }
      },
    });
  }

  /**
   * 6. PERBARUI DATA SAPI
   */
  async update(id: number, data: any) {
    const updated = await this.prisma.livestock.update({
      where: { id },
      data: {
        status: data.status,
        zone: data.zone,
        currentWeight: data.currentWeight
          ? parseFloat(data.currentWeight)
          : undefined,
      },
    });

    await this.redis.del(`livestock:stats:${updated.zone}`);
    await this.redis.del('dashboard:farm-summary');
    return updated;
  }

  /**
   * 7. HAPUS DATA SAPI
   */
  async remove(id: number) {
    const deleted = await this.prisma.livestock.delete({
      where: { id },
    });
    await this.redis.del(`livestock:stats:${deleted.zone}`);
    await this.redis.del('dashboard:farm-summary');
    return deleted;
  }
}