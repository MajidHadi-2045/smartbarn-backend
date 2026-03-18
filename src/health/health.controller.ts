// src/health/health.controller.ts
import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  // Minta data 2 kartu ringkasan atas
  @Get('summary')
  getSummary() {
    return this.healthService.getHealthSummary();
  }

  // Minta data tabel riwayat pemeriksaan
  @Get()
  findAll() {
    return this.healthService.findAllRecords();
  }

  // Submit form "Input Kondisi Sakit"
  @Post()
  create(@Body() data: any) {
    return this.healthService.createRecord(data);
  }

  // Edit rekam medis
  @Patch(':id')
  update(@Param('id') id: string, @Body() data: any) {
    return this.healthService.updateRecord(+id, data);
  }

  // Hapus rekam medis
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.healthService.removeRecord(+id);
  }
}