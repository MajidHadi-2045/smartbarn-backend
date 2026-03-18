// src/environment/environment.controller.ts
import { Controller, Post, Body, Get, Param, Patch } from '@nestjs/common';
import { EnvironmentService } from './environment.service';
import { EnvironmentGateway } from './environment.gateway';
import { Redis } from 'ioredis';

@Controller('environment')
export class EnvironmentController {
  private redis: Redis;

  constructor(
    private environmentService: EnvironmentService,
    private gateway: EnvironmentGateway,
  ) {
    // Sesuaikan konfigurasi ini saat deploy ke VPS
    this.redis = new Redis({ host: 'localhost', port: 6379 });
  }

  // ==========================================
  // A. ENDPOINT PENERIMA SENSOR DARI ESP32 / SIMULATOR
  // ==========================================
  @Post('sensor')
  async receiveData(@Body() data: any) {
    // 1. Hot Path: Update Redis & Broadcast ke Frontend
    if (data.type === 'zone_sensor') {
      await this.redis.set(`live:${data.zone}`, JSON.stringify(data));
      this.gateway.server.emit('sensor-update', data);
    } else if (data.type === 'wind_sensor') {
      await this.redis.set('live:windspeed', JSON.stringify(data));
      this.gateway.server.emit('wind-update', data);
    }

    // 2. Cold Path: DIRECT INSERT ke PostgreSQL (Tanpa BullMQ)
    await this.environmentService.saveSensorData(data);

    return { status: 'success' };
  }

  // ==========================================
  // B. ENDPOINT UNTUK DASHBOARD UI (GRAFIK & LIVE)
  // ==========================================
  @Get('live/:zone')
  async getLive(@Param('zone') zone: string) {
    const data = await this.redis.get(`live:${zone}`);
    return data ? JSON.parse(data) : null;
  }

  @Get('trend/:zone')
  async getTrend(@Param('zone') zone: string) {
    return this.environmentService.getTrendData(zone);
  }

  @Get('circulation')
  async getCirculation() {
    return this.environmentService.getLatestWindspeed();
  }

  // ==========================================
  // C. ENDPOINT KONTROL AKTUATOR (KIPAS, SPRINKLER, LAMPU)
  // ==========================================
  @Get('actuator/:zone')
  async getActuatorState(@Param('zone') zone: string) {
    return this.environmentService.getActuatorState(zone);
  }

  @Patch('actuator/:zone')
  async toggleActuator(
    @Param('zone') zone: string,
    @Body() body: { device: 'fanOn' | 'sprinklerOn' | 'lampOn'; state: boolean },
  ) {
    const result = await this.environmentService.toggleActuator(
      zone,
      body.device,
      body.state,
    );

    // Tembakkan perintah balik ke ESP32!
    this.gateway.server.emit(`actuator-command-${zone}`, {
      device: body.device,
      command: body.state ? 'ON' : 'OFF',
    });

    return result;
  }
}