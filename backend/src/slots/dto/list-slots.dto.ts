import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { SlotStatus } from '@shared/types';

const SLOT_STATUS_VALUES: SlotStatus[] = [
  'pending',
  'reserved',
  'done',
  'missing',
  'cancelled',
];

export class ListSlotsQueryDto {
  @ApiPropertyOptional({ example: '2026-07-16' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-07-22' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ enum: SLOT_STATUS_VALUES })
  @IsOptional()
  @IsIn(SLOT_STATUS_VALUES)
  status?: SlotStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  professionalId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Type(() => String)
  patient?: string;
}
