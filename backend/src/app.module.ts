import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { buildTypeOrmOptions } from './config/typeorm.config';
import { InfrastructureModule } from './infrastructure/infrastructure.module';
import { ProfessionalsModule } from './professionals/professionals.module';
import { SlotsModule } from './slots/slots.module';
import { ReservationsModule } from './reservations/reservations.module';
import { SettingsModule } from './settings/settings.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => buildTypeOrmOptions(config),
    }),
    InfrastructureModule,
    ProfessionalsModule,
    ReservationsModule,
    SlotsModule,
    SettingsModule,
  ],
})
export class AppModule {}
