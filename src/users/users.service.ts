// src/users/users.service.ts
import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Redis } from 'ioredis';
import * as bcrypt from 'bcrypt'; // Tambahan untuk Keamanan

@Injectable()
export class UsersService {
  private redis: Redis;

  constructor(private prisma: PrismaService) {
    this.redis = new Redis({ host: 'localhost', port: 6379 });
  }

  // ==========================================
  // BAGIAN 1: MANAJEMEN STAF & PROFIL
  // ==========================================
  async getAllStaff() {
    const cacheKey = 'users:staff-list';

    const cachedData = await this.redis.get(cacheKey);
    if (cachedData) return JSON.parse(cachedData);

    const staff = await this.prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        task: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    await this.redis.set(cacheKey, JSON.stringify(staff), 'EX', 3600);
    return staff;
  }

  async createStaff(data: any) {
    // SECURITY: Enkripsi password menggunakan bcrypt (Salt Rounds: 10)
    const hashedPassword = await bcrypt.hash(data.password, 10);

    const newStaff = await this.prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        password: hashedPassword, // Simpan password yang sudah diacak
        role: data.role,
        task: data.task,
        phone: data.phone,
      },
    });
    
    await this.redis.del('users:staff-list');
    return newStaff;
  }

  async getUserProfile(id: number) {
    const cacheKey = `users:profile:${id}`;
    
    const cachedProfile = await this.redis.get(cacheKey);
    if (cachedProfile) return JSON.parse(cachedProfile);

    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, phone: true, role: true, createdAt: true },
    });

    if (user) await this.redis.set(cacheKey, JSON.stringify(user), 'EX', 3600);
    return user;
  }

  // ==========================================
  // BAGIAN 2: PERMINTAAN MASUK / PENGAJUAN AKUN
  // ==========================================
  async getPendingRequests() {
    return this.prisma.userRequest.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRequest(data: any) {
    return this.prisma.userRequest.create({
      data: {
        requester: data.requester,
        calonName: data.calonName,
        calonEmail: data.calonEmail,
        posisi: data.posisi,
        alasan: data.alasan,
      },
    });
  }

  async processRequest(id: number, action: 'TERIMA' | 'TOLAK') {
    const request = await this.prisma.userRequest.findUnique({ where: { id } });
    if (!request) throw new BadRequestException('Permintaan tidak ditemukan');

    if (action === 'TOLAK') {
      return this.prisma.userRequest.update({
        where: { id },
        data: { status: 'REJECTED' },
      });
    }

    // Jika 'TERIMA', buat password sementara & enkripsi
    const defaultPassword = 'defaultPassword123!';
    const hashedPassword = await bcrypt.hash(defaultPassword, 10);

    // STABILITAS: Gunakan Prisma Transaction agar aksi ini berjalan atomik
    const [newUser, updatedRequest] = await this.prisma.$transaction([
      this.prisma.user.create({
        data: {
          name: request.calonName,
          email: request.calonEmail,
          password: hashedPassword, // Aman!
          role: request.posisi as any, // Cast ke Enum Role
          status: 'AKTIF',
        },
      }),
      this.prisma.userRequest.update({
        where: { id },
        data: { status: 'ACCEPTED' },
      })
    ]);

    // Reset cache karena ada penambahan tim baru
    await this.redis.del('users:staff-list');

    return newUser;
  }
}