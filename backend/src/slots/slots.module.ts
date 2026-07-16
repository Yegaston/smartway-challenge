import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Slot } from './entities/slot.entity';
import { SlotsService } from './slots.service';
import { SlotsController } from './slots.controller';
import { ProfessionalsModule } from '../professionals/professionals.module';
import { ReservationsModule } from '../reservations/reservations.module';
import { SettingsModule } from '../settings/settings.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Slot]),
    ProfessionalsModule,
    forwardRef(() => ReservationsModule),
    forwardRef(() => SettingsModule),
  ],
  controllers: [SlotsController],
  providers: [SlotsService],
  exports: [SlotsService, TypeOrmModule],
})
export class SlotsModule {}
