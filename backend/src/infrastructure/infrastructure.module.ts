import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HealthModule } from './health/health.module';
import { SeedService } from './seed/seed.service';
import { Professional } from '../professionals/entities/professional.entity';

@Module({
  imports: [HealthModule, TypeOrmModule.forFeature([Professional])],
  providers: [SeedService],
  exports: [SeedService],
})
export class InfrastructureModule {}
