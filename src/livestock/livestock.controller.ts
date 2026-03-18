// src/livestock/livestock.controller.ts
import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { LivestockService } from './livestock.service';
import { LivestockGateway } from './livestock.gateway';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';

@Controller('livestock')
export class LivestockController {
  private redis: Redis;

  constructor(
    private readonly livestockService: LivestockService,
    private gateway: LivestockGateway, // Jalur WebSocket untuk EKG
    @InjectQueue('vital-queue') private vitalQueue: Queue, // Jalur Antrean untuk PostgreSQL
  ) {
    this.redis = new Redis({ host: 'localhost', port: 6379 });
  }

  // ==========================================
  // 1. ENDPOINT IOT SENSOR KALUNG SAPI (HIGH VELOCITY)
  // Payload ESP32: { "cattleId": "C-302", "heartRate": 65, "bodyTemperature": 39.5 }
  // ==========================================
  @Post('vital')
  async receiveVitalData(@Body() data: any) {
    // A. HOT PATH: Simpan status vital TERAKHIR di RAM (Redis)
    await this.redis.set(`vital:${data.cattleId}`, JSON.stringify(data));
    
    // B. HOT PATH: Pancarkan langsung ke Frontend untuk grafik EKG bergerak
    this.gateway.server.emit(`vital-update-${data.cattleId}`, data);

    // C. COLD PATH: Masukkan ke antrean untuk disimpan pelan-pelan ke PostgreSQL
    await this.vitalQueue.add('save-vital', data, { removeOnComplete: true });

    return { status: 'success', message: 'Data received' };
  }

  // ==========================================
  // 2. ENDPOINT DASHBOARD & FILTER (STATIS)
  // Harus diletakkan di atas endpoint dinamis /:id
  // ==========================================
  @Get('stats/:zone')
  getStats(@Param('zone') zone: string) {
    return this.livestockService.getDashboardStats(zone);
  }

  @Get('zone/:zone')
  getByZone(@Param('zone') zone: string) {
    return this.livestockService.findAllByZone(zone);
  }

  // ==========================================
  // 3. ENDPOINT CRUD STANDAR (DINAMIS & UMUM)
  // ==========================================
  @Post()
  create(@Body() data: any) {
    if (data.birthDate) {
      data.birthDate = new Date(data.birthDate);
    }
    return this.livestockService.create(data);
  }

  @Get()
  findAll() {
    return this.livestockService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.livestockService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() data: any) {
    return this.livestockService.update(+id, data);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.livestockService.remove(+id);
  }
}