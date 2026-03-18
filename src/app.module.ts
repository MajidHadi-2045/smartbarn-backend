import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { LivestockModule } from './livestock/livestock.module';
import { HealthModule } from './health/health.module';
import { FeedModule } from './feed/feed.module';
import { UsersModule } from './users/users.module';
import { ReportsModule } from './reports/reports.module';
import { EnvironmentModule } from './environment/environment.module';

@Module({
  imports: [PrismaModule, AuthModule, DashboardModule, LivestockModule, HealthModule, FeedModule, UsersModule, ReportsModule, EnvironmentModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
