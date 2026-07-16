import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { SlotStatus, SLOT_CAPACITY } from '@shared/types';
import { Reservation } from './entities/reservation.entity';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { SlotsService } from '../slots/slots.service';
import { Slot } from '../slots/entities/slot.entity';

@Injectable()
export class ReservationsService {
  constructor(
    @InjectRepository(Reservation)
    private readonly reservations: Repository<Reservation>,
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(forwardRef(() => SlotsService))
    private readonly slotsService: SlotsService,
  ) {}

  async create(
    slotId: string,
    dto: CreateReservationDto,
  ): Promise<Reservation> {
    return this.dataSource.transaction(async (manager) => {
      const slotRepo = manager.getRepository(Slot);
      const reservationRepo = manager.getRepository(Reservation);

      const isPostgres = this.dataSource.options.type === 'postgres';
      const slot = isPostgres
        ? await slotRepo
            .createQueryBuilder('slot')
            .setLock('pessimistic_write')
            .where('slot.id = :id', { id: slotId })
            .getOne()
        : await slotRepo.findOne({ where: { id: slotId } });

      if (!slot) {
        throw new NotFoundException('Turno no encontrado.');
      }

      if (
        slot.status === 'cancelled' ||
        slot.status === 'done' ||
        slot.status === 'missing'
      ) {
        throw new ConflictException(
          'El turno no está disponible para reservar.',
        );
      }

      if (slot.startsAt.getTime() <= Date.now()) {
        throw new ConflictException(
          'No se puede reservar un turno que ya pasó.',
        );
      }

      const activeCount = await reservationRepo
        .createQueryBuilder('r')
        .where('r.slotId = :slotId', { slotId })
        .andWhere("r.status = 'active'")
        .getCount();

      if (activeCount >= SLOT_CAPACITY) {
        throw new ConflictException('El turno ya tiene 5 reservas activas.');
      }

      const reservation = reservationRepo.create({
        slotId,
        patientName: dto.patientName,
        patientEmail: dto.patientEmail,
        patientPhone: dto.patientPhone,
        status: 'active',
      });
      const saved = await reservationRepo.save(reservation);

      if (slot.status === 'pending') {
        const next: SlotStatus = 'reserved';
        slot.status = next;
        await slotRepo.save(slot);
      }

      return saved;
    });
  }

  async cancel(reservationId: string): Promise<Reservation> {
    return this.dataSource.transaction(async (manager) => {
      const reservationRepo = manager.getRepository(Reservation);
      const slotRepo = manager.getRepository(Slot);

      const reservation = await reservationRepo.findOne({
        where: { id: reservationId },
      });
      if (!reservation) {
        throw new NotFoundException('Reserva no encontrada.');
      }
      if (reservation.status === 'cancelled') {
        throw new BadRequestException('La reserva ya está cancelada.');
      }

      reservation.status = 'cancelled';
      reservation.cancelledAt = new Date();
      const saved = await reservationRepo.save(reservation);

      const slot = await slotRepo.findOne({
        where: { id: reservation.slotId },
      });
      if (!slot) {
        return saved;
      }

      if (
        slot.status === 'cancelled' ||
        slot.status === 'done' ||
        slot.status === 'missing'
      ) {
        return saved;
      }

      const remainingActive = await reservationRepo
        .createQueryBuilder('r')
        .where('r.slotId = :slotId', { slotId: slot.id })
        .andWhere("r.status = 'active'")
        .getCount();

      if (remainingActive === 0 && slot.status === 'reserved') {
        slot.status = 'pending';
        await slotRepo.save(slot);
      }

      return saved;
    });
  }
}
