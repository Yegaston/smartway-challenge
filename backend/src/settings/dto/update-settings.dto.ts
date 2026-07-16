import { IsOptional, IsString, Matches } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { UpdateSettingsPayload } from '@shared/types';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export class UpdateSettingsDto implements UpdateSettingsPayload {
  @ApiPropertyOptional({ example: '20:00' })
  @IsOptional()
  @IsString()
  @Matches(HHMM, { message: 'autoUpdateHour debe tener formato HH:MM' })
  autoUpdateHour?: string;

  @ApiPropertyOptional({ example: '09:00' })
  @IsOptional()
  @IsString()
  @Matches(HHMM, { message: 'workStart debe tener formato HH:MM' })
  workStart?: string;

  @ApiPropertyOptional({ example: '18:00' })
  @IsOptional()
  @IsString()
  @Matches(HHMM, { message: 'workEnd debe tener formato HH:MM' })
  workEnd?: string;
}
