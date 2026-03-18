// src/environment/environment.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EnvironmentService {
  constructor(private prisma: PrismaService) {}

  // ==========================================
  // DIRECT INSERT: Simpan Data Lingkungan (Cold Path)
  // ==========================================
  async saveSensorData(data: any) {
    if (data.type === 'zone_sensor') {
      return this.prisma.environmentData.create({
        data: {
          zone: data.zone,
          temperature: parseFloat(data.temperature),
          humidity: parseFloat(data.humidity),
          ammonia: parseFloat(data.ammonia),
        },
      });
    } else if (data.type === 'wind_sensor') {
      return this.prisma.airCirculation.create({
        data: {
          windspeed: parseFloat(data.windspeed),
        },
      });
    }
  }

  // ==========================================
  // 1. FITUR SENSOR & GRAFIK
  // ==========================================
  async getTrendData(zone: string) {
    return this.prisma.environmentData.findMany({
      where: { zone: zone },
      orderBy: { timestamp: 'asc' },
      take: 24, 
    });
  }

  async getLatestWindspeed() {
    return this.prisma.airCirculation.findFirst({
      orderBy: { timestamp: 'desc' },
    });
  }

  // ==========================================
  // 2. FITUR KONTROL AKTUATOR (KIPAS, SPRINKLER, LAMPU)
  // ==========================================
  async getActuatorState(zone: string) {
    let state = await this.prisma.actuatorState.findUnique({
      where: { zone: zone },
    });

    if (!state) {
      state = await this.prisma.actuatorState.create({
        data: { zone: zone, fanOn: false, sprinklerOn: false, lampOn: false },
      });
    }

    return state;
  }

  async toggleActuator(
    zone: string,
    device: 'fanOn' | 'sprinklerOn' | 'lampOn',
    value: boolean,
  ) {
    return this.prisma.actuatorState.upsert({
      where: { zone: zone },
      update: { [device]: value },
      create: {
        zone: zone,
        [device]: value,
      },
    });
  }
}