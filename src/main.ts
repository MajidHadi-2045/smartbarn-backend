import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // 1. AKTIFKAN CORS: Agar Frontend bisa memanggil API
  app.enableCors({
    origin: '*', // Di tahap produksi, ganti dengan domain frontend Anda
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  });

  // 2. AKTIFKAN GLOBAL PIPES: Agar input data otomatis divalidasi
  app.useGlobalPipes(new ValidationPipe());

  // 3. BACA PORT DARI .env
  const port = process.env.PORT || 3000;

  await app.listen(port);
  console.log(`🚀 SmartBarn Backend is running on port: ${port}`);
}
bootstrap();