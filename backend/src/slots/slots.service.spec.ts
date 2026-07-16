import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule, getRepositoryToken } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { ConflictException, BadRequestException } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ProfessionalsModule } from '../professionals/professionals.module';
import { SlotsModule } from '../slots/slots.module';
import { ReservationsModule } from '../reservations/reservations.module';
import { SettingsModule } from '../settings/settings.module';
import { Professional } from '../professionals/entities/professional.entity';
import { Slot } from '../slots/entities/slot.entity';
import { Reservation } from '../reservations/entities/reservation.entity';
import { Settings } from '../settings/entities/settings.entity';
import { SlotsService } from './slots.service';
import { ReservationsService } from '../reservations/reservations.service';
import { SettingsService } from '../settings/settings.service';
import { CreateReservationDto } from '../reservations/dto/create-reservation.dto';

interface FixtureRefs {
  module: TestingModule;
  slotsService: SlotsService;
  reservationsService: ReservationsService;
  settingsService: SettingsService;
  slotsRepo: Repository<Slot>;
  reservationsRepo: Repository<Reservation>;
  settingsRepo: Repository<Settings>;
  dataSource: DataSource;
  proA: Professional;
  proB: Professional;
}

async function buildModule(): Promise<FixtureRefs> {
  const module: TestingModule = await Test.createTestingModule({
    imports: [
      TypeOrmModule.forRoot({
        type: 'better-sqlite3',
        database: ':memory:',
        dropSchema: true,
        entities: [Professional, Slot, Reservation, Settings],
        synchronize: true,
      }),
      ScheduleModule.forRoot(),
      ProfessionalsModule,
      ReservationsModule,
      SlotsModule,
      SettingsModule,
    ],
  }).compile();

  const prosRepo = module.get<Repository<Professional>>(
    getRepositoryToken(Professional),
  );
  const proA = prosRepo.create({
    name: 'Dra. María González',
    specialty: 'Cardiología',
  });
  const proB = prosRepo.create({
    name: 'Dr. Juan Pérez',
    specialty: 'Clínica Médica',
  });
  await prosRepo.save([proA, proB]);

  return {
    module,
    slotsService: module.get(SlotsService),
    reservationsService: module.get(ReservationsService),
    settingsService: module.get(SettingsService),
    slotsRepo: module.get<Repository<Slot>>(getRepositoryToken(Slot)),
    reservationsRepo: module.get<Repository<Reservation>>(
      getRepositoryToken(Reservation),
    ),
    settingsRepo: module.get<Repository<Settings>>(getRepositoryToken(Settings)),
    dataSource: module.get(DataSource),
    proA,
    proB,
  };
}

function makeReservationDto(suffix: string): CreateReservationDto {
  return {
    patientName: `Patient ${suffix}`,
    patientEmail: `patient${suffix}@example.com`,
    patientPhone: `+54911000000${suffix}`,
  };
}

async function createFutureSlot(
  refs: FixtureRefs,
  pro: Professional,
  hoursAhead = 2,
  status: 'pending' | 'reserved' = 'pending',
): Promise<Slot> {
  const slot = refs.slotsRepo.create({
    professionalId: pro.id,
    startsAt: new Date(Date.now() + hoursAhead * 60 * 60 * 1000),
    status,
  });
  return refs.slotsRepo.save(slot);
}

async function createPastSlot(
  refs: FixtureRefs,
  pro: Professional,
  hoursAgo = 2,
  status: 'pending' | 'reserved' = 'pending',
): Promise<Slot> {
  const slot = refs.slotsRepo.create({
    professionalId: pro.id,
    startsAt: new Date(Date.now() - hoursAgo * 60 * 60 * 1000),
    status,
  });
  return refs.slotsRepo.save(slot);
}

describe('SlotsService + ReservationsService (state machine)', () => {
  let refs: FixtureRefs;

  beforeEach(async () => {
    refs = await buildModule();
  });

  afterEach(async () => {
    await refs.module.close();
  });

  it('1) allows exactly 5 reservations and rejects the 6th with ConflictException', async () => {
    const slot = await createFutureSlot(refs, refs.proA);
    for (let i = 1; i <= 5; i++) {
      const r = await refs.reservationsService.create(slot.id, makeReservationDto(String(i)));
      expect(r.status).toBe('active');
    }
    const after = await refs.slotsRepo.findOne({ where: { id: slot.id } });
    expect(after?.status).toBe('reserved');

    await expect(
      refs.reservationsService.create(slot.id, makeReservationDto('6')),
    ).rejects.toThrow(ConflictException);
    await expect(
      refs.reservationsService.create(slot.id, makeReservationDto('6')),
    ).rejects.toThrow('El turno ya tiene 5 reservas activas.');
  });

  it('2) rejects booking a past slot', async () => {
    const slot = await createPastSlot(refs, refs.proA);
    await expect(
      refs.reservationsService.create(slot.id, makeReservationDto('1')),
    ).rejects.toThrow('No se puede reservar un turno que ya pasó.');
  });

  it.each(['cancelled', 'done', 'missing'] as const)(
    '3) rejects booking a %s slot',
    async (status) => {
      const slot = await createFutureSlot(refs, refs.proA, 3, 'pending');
      slot.status = status;
      await refs.slotsRepo.save(slot);
      await expect(
        refs.reservationsService.create(slot.id, makeReservationDto('1')),
      ).rejects.toThrow('El turno no está disponible para reservar.');
    },
  );

  it('4) cancelling the last active reservation returns the slot to pending', async () => {
    const slot = await createFutureSlot(refs, refs.proA);
    const r1 = await refs.reservationsService.create(
      slot.id,
      makeReservationDto('1'),
    );
    const r2 = await refs.reservationsService.create(
      slot.id,
      makeReservationDto('2'),
    );
    expect((await refs.slotsRepo.findOneBy({ id: slot.id }))?.status).toBe(
      'reserved',
    );

    await refs.reservationsService.cancel(r1.id);
    expect((await refs.slotsRepo.findOneBy({ id: slot.id }))?.status).toBe(
      'reserved',
    );

    await refs.reservationsService.cancel(r2.id);
    expect((await refs.slotsRepo.findOneBy({ id: slot.id }))?.status).toBe(
      'pending',
    );
  });

  it('5) cancelling a non-last reservation leaves the slot as reserved', async () => {
    const slot = await createFutureSlot(refs, refs.proA);
    const r1 = await refs.reservationsService.create(
      slot.id,
      makeReservationDto('1'),
    );
    await refs.reservationsService.create(slot.id, makeReservationDto('2'));
    expect((await refs.slotsRepo.findOneBy({ id: slot.id }))?.status).toBe(
      'reserved',
    );

    await refs.reservationsService.cancel(r1.id);
    expect((await refs.slotsRepo.findOneBy({ id: slot.id }))?.status).toBe(
      'reserved',
    );
  });

  it('6) cancelling a whole slot cascades to all its active reservations', async () => {
    const slot = await createFutureSlot(refs, refs.proA);
    const r1 = await refs.reservationsService.create(
      slot.id,
      makeReservationDto('1'),
    );
    const r2 = await refs.reservationsService.create(
      slot.id,
      makeReservationDto('2'),
    );
    const r3 = await refs.reservationsService.create(
      slot.id,
      makeReservationDto('3'),
    );

    await refs.slotsService.cancelSlot(slot.id);

    const slotAfter = await refs.slotsRepo.findOneBy({ id: slot.id });
    expect(slotAfter?.status).toBe('cancelled');

    const reservations = await refs.reservationsRepo.find({
      where: [{ id: r1.id }, { id: r2.id }, { id: r3.id }],
    });
    expect(reservations.every((r) => r.status === 'cancelled')).toBe(true);
  });

  it('7) daily job: pending past → missing, reserved past → done, future untouched', async () => {
    const pastPending = await createPastSlot(refs, refs.proA, 2, 'pending');
    const pastReserved = await createPastSlot(refs, refs.proB, 3, 'reserved');
    const futurePending = await createFutureSlot(refs, refs.proA, 5, 'pending');
    const futureReserved = await createFutureSlot(refs, refs.proB, 5, 'reserved');

    const result = await refs.slotsService.runDailyJob();
    expect(result.updatedPending).toBe(1);
    expect(result.updatedReserved).toBe(1);

    expect(
      (await refs.slotsRepo.findOneBy({ id: pastPending.id }))?.status,
    ).toBe('missing');
    expect(
      (await refs.slotsRepo.findOneBy({ id: pastReserved.id }))?.status,
    ).toBe('done');
    expect(
      (await refs.slotsRepo.findOneBy({ id: futurePending.id }))?.status,
    ).toBe('pending');
    expect(
      (await refs.slotsRepo.findOneBy({ id: futureReserved.id }))?.status,
    ).toBe('reserved');
  });

  it('8) lazy generation: calling list twice for the same range does not create duplicates', async () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const fromStr = today.toISOString().slice(0, 10);
    const toStr = fromStr;

    const first = await refs.slotsService.list({ from: fromStr, to: toStr });
    const countAfterFirst = await refs.slotsRepo.count();

    const second = await refs.slotsService.list({ from: fromStr, to: toStr });
    const countAfterSecond = await refs.slotsRepo.count();

    expect(countAfterFirst).toBe(countAfterSecond);
    expect(first.length).toBe(second.length);
    expect(first.length).toBeGreaterThan(0);
  });

  it('9) patient filter matches name/email/phone against active reservations', async () => {
    const slotA = await createFutureSlot(refs, refs.proA);
    const slotB = await createFutureSlot(refs, refs.proB);
    const slotC = await createFutureSlot(refs, refs.proA, 4);

    await refs.reservationsService.create(slotA.id, {
      patientName: 'Juan Perez',
      patientEmail: 'juan@example.com',
      patientPhone: '+549111111',
    });
    await refs.reservationsService.create(slotB.id, {
      patientName: 'Maria Lopez',
      patientEmail: 'maria@example.com',
      patientPhone: '+549222222',
    });
    await refs.reservationsService.create(slotC.id, {
      patientName: 'Carlos',
      patientEmail: 'carlos@example.com',
      patientPhone: '+549333333',
    });

    const byName = await refs.slotsService.list({ patient: 'juan' });
    expect(byName.map((s) => s.id)).toEqual([slotA.id]);

    const byEmail = await refs.slotsService.list({ patient: 'maria@' });
    expect(byEmail.map((s) => s.id)).toEqual([slotB.id]);

    const byPhone = await refs.slotsService.list({ patient: '333' });
    expect(byPhone.map((s) => s.id)).toEqual([slotC.id]);
  });

  it('10) date range > 31 days is rejected with BadRequestException', async () => {
    await expect(
      refs.slotsService.list({
        from: '2026-01-01',
        to: '2026-03-01',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
