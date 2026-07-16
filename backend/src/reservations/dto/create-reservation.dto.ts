import { IsEmail, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { CreateReservationPayload } from '@shared/types';

export class CreateReservationDto implements CreateReservationPayload {
  @ApiProperty({ example: 'Juan Pérez' })
  @IsString()
  @MinLength(1)
  patientName!: string;

  @ApiProperty({ example: 'juan@example.com' })
  @IsEmail()
  patientEmail!: string;

  @ApiProperty({ example: '+5491122334455' })
  @IsString()
  @MinLength(1)
  patientPhone!: string;
}
