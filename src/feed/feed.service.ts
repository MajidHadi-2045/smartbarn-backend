// src/feed/feed.service.ts
import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Redis } from 'ioredis';

@Injectable()
export class FeedService {
  private redis: Redis;

  constructor(private prisma: PrismaService) {
    this.redis = new Redis({ host: 'localhost', port: 6379 });
  }

  // ==========================================
  // BAGIAN 1: MANAJEMEN SILO (STOK PAKAN)
  // Direct Database (Tanpa Cache untuk hindari Race Condition)
  // ==========================================
  
  async getAllSilos() {
    return this.prisma.silo.findMany({
      orderBy: { id: 'asc' },
    });
  }

  // Mengubah stok dengan Validasi (Mencegah Minus & Optimasi Query)
  async updateStock(id: number, amount: number, type: 'ADD' | 'SUBTRACT') {
    // 1. Ambil data silo saat ini
    const silo = await this.prisma.silo.findUnique({ where: { id } });
    if (!silo) throw new BadRequestException('Silo tidak ditemukan');

    // 2. Hitung stok baru
    let newStock = type === 'ADD' ? silo.currentStock + amount : silo.currentStock - amount;
    
    // Cegah stok menjadi minus (negatif)
    if (newStock < 0) {
      throw new BadRequestException('Pengurangan gagal, stok tidak mencukupi!');
    }

    // 3. Tentukan status baru (KRITIS jika stok <= 20% dari kapasitas)
    const newStatus = newStock <= (silo.capacity * 0.2) ? 'KRITIS' : 'AMAN';

    // 4. Lakukan 1 kali Update ke Database (Lebih efisien)
    return this.prisma.silo.update({
      where: { id },
      data: { 
        currentStock: newStock,
        status: newStatus 
      },
    });
  }

  // ==========================================
  // BAGIAN 2: MANAJEMEN JADWAL PAKAN
  // Menggunakan Cache-Aside
  // ==========================================

  async getSchedules() {
    const cacheKey = 'feed:schedules';

    // 1. Cek Cache Redis
    const cachedData = await this.redis.get(cacheKey);
    if (cachedData) {
      return JSON.parse(cachedData);
    }

    // 2. Ambil dari PostgreSQL jika cache kosong
    const schedules = await this.prisma.feedingSchedule.findMany({
      orderBy: { time: 'asc' }, // Urutkan dari pagi ke malam
    });

    // 3. Simpan ke Cache selama 1 jam (3600 detik)
    await this.redis.set(cacheKey, JSON.stringify(schedules), 'EX', 3600);

    return schedules;
  }

  async createSchedule(data: any) {
    const newSchedule = await this.prisma.feedingSchedule.create({
      data: {
        time: data.time,
        location: data.location,
        feedType: data.feedType,
        status: data.status || 'TERJADWAL',
      },
    });
    
    // Hapus cache lama agar data baru bisa langsung terlihat
    await this.redis.del('feed:schedules'); 
    return newSchedule;
  }

  async updateSchedule(id: number, data: any) {
    const updated = await this.prisma.feedingSchedule.update({
      where: { id },
      data,
    });
    await this.redis.del('feed:schedules'); // Invalidasi cache
    return updated;
  }

  async removeSchedule(id: number) {
    await this.prisma.feedingSchedule.delete({ where: { id } });
    await this.redis.del('feed:schedules'); // Invalidasi cache
    return { message: 'Jadwal dihapus' };
  }
}