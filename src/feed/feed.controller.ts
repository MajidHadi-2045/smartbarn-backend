// src/feed/feed.controller.ts
import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { FeedService } from './feed.service';

@Controller('feed')
export class FeedController {
  constructor(private readonly feedService: FeedService) {}

  // --- ENDPOINT SILO ---
  @Get('silo')
  getSilos() {
    return this.feedService.getAllSilos();
  }

  // Contoh Payload JSON untuk frontend: { "amount": 50, "type": "ADD" }
  @Patch('silo/:id/stock')
  updateStock(
    @Param('id') id: string, 
    @Body() body: { amount: number, type: 'ADD' | 'SUBTRACT' }
  ) {
    return this.feedService.updateStock(+id, body.amount, body.type);
  }

  // --- ENDPOINT JADWAL PAKAN ---
  @Get('schedule')
  getSchedules() {
    return this.feedService.getSchedules();
  }

  @Post('schedule')
  createSchedule(@Body() data: any) {
    return this.feedService.createSchedule(data);
  }

  @Patch('schedule/:id')
  updateSchedule(@Param('id') id: string, @Body() data: any) {
    return this.feedService.updateSchedule(+id, data);
  }

  @Delete('schedule/:id')
  removeSchedule(@Param('id') id: string) {
    return this.feedService.removeSchedule(+id);
  }
}