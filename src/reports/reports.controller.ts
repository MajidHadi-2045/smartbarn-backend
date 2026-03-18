// src/reports/reports.controller.ts
import { Controller, Get, Query, Res, BadRequestException } from '@nestjs/common';
import type { Response } from 'express';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('download')
  async downloadReport(
    @Query('jenis') jenis: string,
    @Query('start') start: string,
    @Query('end') end: string,
    @Query('format') format: 'CSV' | 'XLSX' | 'PDF',
    @Res() res: Response, 
  ) {
    if (!jenis || !start || !end || !format) {
      throw new BadRequestException('Parameter laporan tidak lengkap (jenis, start, end, format wajib diisi)');
    }

    const file = await this.reportsService.generateReport(jenis, start, end, format);

    res.setHeader('Content-Type', file.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=Laporan_${jenis.replace(/\s+/g, '_')}_${start}.${file.extension}`,
    );

    res.send(file.buffer);
  }
}