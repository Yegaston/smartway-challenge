import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Reservation, Slot } from '@shared/types';
import { SlotsService } from './slots.service';
import { ListSlotsQueryDto } from './dto/list-slots.dto';
import { CreateReservationDto } from '../reservations/dto/create-reservation.dto';
import { ReservationsService } from '../reservations/reservations.service';
import { Slot as SlotEntity } from './entities/slot.entity';
import { Reservation as ReservationEntity } from '../reservations/entities/reservation.entity';

@ApiTags('slots')
@Controller('slots')
export class SlotsController {
  constructor(
    private readonly slotsService: SlotsService,
    private readonly reservationsService: ReservationsService,
  ) {}

  @Get()
  list(@Query() query: ListSlotsQueryDto): Promise<Slot[]> {
    return this.slotsService.list(query);
  }

  @Post(':id/reservations')
  @HttpCode(201)
  @ApiOperation({ summary: 'Book a reservation on a slot' })
  reserve(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateReservationDto,
  ): Promise<ReservationEntity> {
    return this.reservationsService.create(id, dto);
  }

  @Patch(':id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancel a whole slot' })
  cancelSlot(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<SlotEntity> {
    return this.slotsService.cancelSlot(id);
  }
}
