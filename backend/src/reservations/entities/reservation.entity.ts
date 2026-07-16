import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import {
  Reservation as ReservationType,
  ReservationStatus,
} from '@shared/types';
import { Slot } from '../../slots/entities/slot.entity';

export const RESERVATION_ENTITY = 'reservations';

@Entity(RESERVATION_ENTITY)
@Index('ix_reservations_slotId', ['slotId'])
export class Reservation {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  slotId!: string;

  @ManyToOne(() => Slot, (s) => s.reservations, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'slotId' })
  slot?: Slot;

  @Column({ type: 'varchar' })
  patientName!: string;

  @Column({ type: 'varchar' })
  patientEmail!: string;

  @Column({ type: 'varchar' })
  patientPhone!: string;

  @Column({ type: 'varchar' })
  status!: ReservationStatus;

  @CreateDateColumn()
  createdAt!: Date;

  @Column({ type: 'datetime', nullable: true })
  cancelledAt!: Date | null;

  toType(): ReservationType {
    return {
      id: this.id,
      slotId: this.slotId,
      patientName: this.patientName,
      patientEmail: this.patientEmail,
      patientPhone: this.patientPhone,
      status: this.status,
      createdAt: this.createdAt.toISOString(),
      cancelledAt: this.cancelledAt ? this.cancelledAt.toISOString() : null,
    };
  }
}
