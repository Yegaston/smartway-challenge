import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  Reservation as ReservationType,
  Settings,
  Slot,
  SlotStatus,
} from '@shared/types';
import { Slot as SlotEntity } from './entities/slot.entity';
import { Reservation } from '../reservations/entities/reservation.entity';
import { Settings as SettingsEntity } from '../settings/entities/settings.entity';
import { ProfessionalsService } from '../professionals/professionals.service';
import { ListSlotsQueryDto } from './dto/list-slots.dto';

const SLOT_DURATION_MINUTES = 30;
const MAX_DAYS = 31;
const SETTINGS_ID = 'singleton';

interface DailyJobResult {
  updatedPending: number;
  updatedReserved: number;
}

interface ParsedTime {
  hour: number;
  minute: number;
}

@Injectable()
export class SlotsService {
  constructor(
    @InjectRepository(SlotEntity)
    private readonly slots: Repository<SlotEntity>,
    @InjectRepository(Reservation)
    private readonly reservations: Repository<Reservation>,
    @InjectRepository(SettingsEntity)
    private readonly settings: Repository<SettingsEntity>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly professionals: ProfessionalsService,
  ) {}

  async list(query: ListSlotsQueryDto): Promise<Slot[]> {
    const { from, to, status, professionalId, patient } = query;
    const range = this.resolveRange(from, to);

    await this.generateRange(range.from, range.to);

    const qb = this.slots
      .createQueryBuilder('slot')
      .leftJoinAndSelect('slot.professional', 'professional')
      .leftJoinAndSelect('slot.reservations', 'reservation')
      .orderBy('slot.startsAt', 'ASC')
      .addOrderBy('reservation.createdAt', 'ASC');

    qb.where('slot.startsAt >= :fromTs', { fromTs: range.from });
    qb.andWhere('slot.startsAt < :toTs', { toTs: range.to });

    if (professionalId) {
      qb.andWhere('slot.professionalId = :professionalId', { professionalId });
    }

    if (patient && patient.trim() !== '') {
      const term = `%${patient.trim().toLowerCase()}%`;
      qb.andWhere(
        `(LOWER(reservation.patientName) LIKE :term OR LOWER(reservation.patientEmail) LIKE :term OR LOWER(reservation.patientPhone) LIKE :term) AND reservation.status = 'active'`,
        { term },
      );
    }

    if (status) {
      qb.andWhere('slot.status = :status', { status });
    }

    const rows = await qb.getMany();
    return this.toSlotsResponse(rows);
  }

  async cancelSlot(id: string): Promise<SlotEntity> {
    return this.dataSource.transaction(async (manager) => {
      const slotRepo = manager.getRepository(SlotEntity);
      const reservationRepo = manager.getRepository(Reservation);

      const slot = await slotRepo.findOne({ where: { id } });
      if (!slot) {
        throw new NotFoundException('Turno no encontrado.');
      }
      if (slot.status === 'cancelled') {
        throw new BadRequestException('El turno ya está cancelado.');
      }
      if (slot.status === 'done' || slot.status === 'missing') {
        throw new BadRequestException(
          'El turno no está disponible para cancelar.',
        );
      }

      slot.status = 'cancelled';
      await slotRepo.save(slot);

      await reservationRepo
        .createQueryBuilder()
        .update(Reservation)
        .set({ status: 'cancelled', cancelledAt: new Date() })
        .where('slotId = :slotId', { slotId: slot.id })
        .andWhere("status = 'active'")
        .execute();

      return slot;
    });
  }

  async runDailyJob(): Promise<DailyJobResult> {
    const now = new Date();
    const updatedPending = await this.slots
      .createQueryBuilder()
      .update(SlotEntity)
      .set({ status: 'missing' })
      .where("status = 'pending'")
      .andWhere('startsAt < :now', { now })
      .execute();

    const updatedReserved = await this.slots
      .createQueryBuilder()
      .update(SlotEntity)
      .set({ status: 'done' })
      .where("status = 'reserved'")
      .andWhere('startsAt < :now', { now })
      .execute();

    return {
      updatedPending: updatedPending.affected ?? 0,
      updatedReserved: updatedReserved.affected ?? 0,
    };
  }

  private async generateRange(from: Date, to: Date): Promise<void> {
    const settings = await this.loadSettings();
    const workStart = this.parseTime(settings.workStart);
    const workEnd = this.parseTime(settings.workEnd);
    if (!workStart || !workEnd) {
      throw new BadRequestException('Configuración de horarios inválida.');
    }
    if (
      workStart.hour * 60 + workStart.minute >=
      workEnd.hour * 60 + workEnd.minute
    ) {
      throw new BadRequestException(
        'La hora de inicio debe ser anterior a la hora de fin.',
      );
    }

    const professionals = await this.professionals.findAll();
    if (professionals.length === 0) {
      return;
    }

    const dayStart = new Date(from);
    dayStart.setHours(0, 0, 0, 0);

    const dayEnd = new Date(to);
    dayEnd.setHours(0, 0, 0, 0);

    for (
      let day = new Date(dayStart);
      day.getTime() < dayEnd.getTime();
      day.setDate(day.getDate() + 1)
    ) {
      const slotsForDay: Array<{
        professionalId: string;
        startsAt: Date;
        status: SlotStatus;
      }> = [];

      const cursor = new Date(day);
      cursor.setHours(workStart.hour, workStart.minute, 0, 0);

      const closing = new Date(day);
      closing.setHours(workEnd.hour, workEnd.minute, 0, 0);

      while (cursor.getTime() < closing.getTime()) {
        for (const professional of professionals) {
          slotsForDay.push({
            professionalId: professional.id,
            startsAt: new Date(cursor),
            status: 'pending',
          });
        }
        cursor.setMinutes(cursor.getMinutes() + SLOT_DURATION_MINUTES);
      }

      if (slotsForDay.length === 0) continue;

      await this.slots
        .createQueryBuilder()
        .insert()
        .into(SlotEntity)
        .values(slotsForDay)
        .orIgnore()
        .execute();
    }
  }

  private resolveRange(
    from: string | undefined,
    to: string | undefined,
  ): { from: Date; to: Date } {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const fromDate = from ? new Date(`${from}T00:00:00`) : new Date(today);
    const toDate = to ? new Date(`${to}T00:00:00`) : new Date(today);

    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
      throw new BadRequestException('Rango de fechas inválido.');
    }

    fromDate.setHours(0, 0, 0, 0);

    const inclusiveTo = new Date(toDate);
    inclusiveTo.setHours(0, 0, 0, 0);
    inclusiveTo.setDate(inclusiveTo.getDate() + 1);

    const diffMs = inclusiveTo.getTime() - fromDate.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays > MAX_DAYS) {
      throw new BadRequestException(
        `El rango no puede superar los ${MAX_DAYS} días.`,
      );
    }

    return { from: fromDate, to: inclusiveTo };
  }

  private parseTime(value: string): ParsedTime | null {
    const match = /^(\d{1,2}):(\d{2})$/.exec(value);
    if (!match) return null;
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    return { hour, minute };
  }

  private async loadSettings(): Promise<Settings> {
    const found = await this.settings.findOne({ where: { id: SETTINGS_ID } });
    if (found) {
      return {
        id: found.id,
        autoUpdateHour: found.autoUpdateHour,
        workStart: found.workStart,
        workEnd: found.workEnd,
      };
    }
    const created = this.settings.create({
      id: SETTINGS_ID,
      autoUpdateHour: '20:00',
      workStart: '09:00',
      workEnd: '18:00',
    });
    const saved = await this.settings.save(created);
    return {
      id: saved.id,
      autoUpdateHour: saved.autoUpdateHour,
      workStart: saved.workStart,
      workEnd: saved.workEnd,
    };
  }

  private toSlotsResponse(rows: SlotEntity[]): Slot[] {
    return rows.map((slot) => {
      const reservations = (slot.reservations ?? [])
        .map((r) => r.toType())
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const activeCount = reservations.filter((r) => r.status === 'active').length;
      return slot.toType(activeCount, reservations as ReservationType[]);
    });
  }
}
