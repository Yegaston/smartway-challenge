import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { Professional } from '../professionals/entities/professional.entity';
import { Slot } from '../slots/entities/slot.entity';
import { Reservation } from '../reservations/entities/reservation.entity';
import { Settings } from '../settings/entities/settings.entity';

export const buildTypeOrmOptions = (
  config: ConfigService,
): TypeOrmModuleOptions => {
  const databaseUrl = config.get<string>('DATABASE_URL');

  if (databaseUrl) {
    return {
      type: 'postgres',
      url: databaseUrl,
      entities: [Professional, Slot, Reservation, Settings],
      synchronize: true,
    };
  }

  return {
    type: 'better-sqlite3',
    database: 'data.sqlite',
    entities: [Professional, Slot, Reservation, Settings],
    synchronize: true,
  };
};
