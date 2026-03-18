// src/reports/reports.service.ts
import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as ExcelJS from 'exceljs';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async generateReport(
    jenisLaporan: string,
    startDate: string,
    endDate: string,
    format: 'CSV' | 'XLSX' | 'PDF',
  ) {
    // 1. Validasi & Set Rentang Tanggal
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999); 

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new BadRequestException('Format tanggal tidak valid');
    }

    let data: any[] = [];
    let columns: any[] = [];

    // 2. Tarik Data Sesuai Pilihan & Lakukan Perataan Data (Flattening)
    switch (jenisLaporan) {
      case 'Laporan Kesehatan Ternak':
        const rawHealth = await this.prisma.health.findMany({
          where: { createdAt: { gte: start, lte: end } },
          include: { livestock: { select: { zone: true } } },
        });
        
        // Flatten data agar ExcelJS tidak menampilkan [object Object]
        data = rawHealth.map((item) => ({
          createdAt: item.createdAt,
          cattleId: item.cattleId,
          zone: item.livestock?.zone || '-', // Ambil data zona dengan aman
          diagnosa: item.diagnosa,
          penanganan: item.penanganan,
          pemeriksa: item.pemeriksa,
          status: item.status,
        }));

        columns = [
          { header: 'Tanggal', key: 'createdAt', width: 20 },
          { header: 'ID Sapi', key: 'cattleId', width: 15 },
          { header: 'Zona', key: 'zone', width: 10 }, // Kolom baru ditambahkan
          { header: 'Diagnosa', key: 'diagnosa', width: 25 },
          { header: 'Penanganan', key: 'penanganan', width: 30 },
          { header: 'Pemeriksa', key: 'pemeriksa', width: 20 },
          { header: 'Status', key: 'status', width: 15 },
        ];
        break;

      case 'Laporan Lingkungan Kandang':
        const rawEnv = await this.prisma.environmentData.findMany({
          where: { timestamp: { gte: start, lte: end } },
          orderBy: { timestamp: 'asc' },
        });
        
        data = rawEnv.map((item) => ({
          timestamp: item.timestamp,
          zone: item.zone,
          temperature: item.temperature,
          humidity: item.humidity,
          ammonia: item.ammonia,
        }));

        columns = [
          { header: 'Waktu', key: 'timestamp', width: 20 },
          { header: 'Zona', key: 'zone', width: 10 },
          { header: 'Suhu (°C)', key: 'temperature', width: 15 },
          { header: 'Kelembapan (%)', key: 'humidity', width: 15 },
          { header: 'Amonia (ppm)', key: 'ammonia', width: 15 },
        ];
        break;

      default:
        throw new BadRequestException('Jenis laporan tidak didukung atau belum diimplementasikan');
    }

    // 3. Susun Dokumen Excel
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Data Laporan');
    worksheet.columns = columns;

    data.forEach((item) => {
      worksheet.addRow(item);
    });

    // 4. Catat Riwayat Pembuatan Laporan ke Database (Sesuai ERD)
    await this.prisma.report.create({
      data: {
        reportType: jenisLaporan,
        startDate: start,
        endDate: end,
        fileFormat: format,
      },
    });

    // 5. Return Buffer sesuai Format
    if (format === 'XLSX') {
      const buffer = await workbook.xlsx.writeBuffer();
      return { 
        buffer, 
        extension: 'xlsx', 
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      };
    } else if (format === 'CSV') {
      const buffer = await workbook.csv.writeBuffer();
      return { 
        buffer, 
        extension: 'csv', 
        contentType: 'text/csv' 
      };
    } else {
      throw new BadRequestException('Format PDF sedang dalam tahap pengembangan');
    }
  }
}