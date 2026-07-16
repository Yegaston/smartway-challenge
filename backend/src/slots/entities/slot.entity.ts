import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { SlotStatus, Reservation as ReservationType } from '@shared/types';
import { Professional } from '../../professionals/entities/professional.entity';
import { Reservation } from '../../reservations/entities/reservation.entity';

export const SLOT_ENTITY = 'slots';

@Entity(SLOT_ENTITY)
@Index('uq_slots_professional_startsAt', ['professionalId', 'startsAt'], {
  unique: true,
})
export class Slot {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  professionalId!: string;

  @ManyToOne(() => Professional, (p) => p.slots, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'professionalId' })
  professional?: Professional;

  @Column({ type: 'datetime' })
  startsAt!: Date;

  @Column({ type: 'varchar' })
  status!: SlotStatus;

  @CreateDateColumn()
  createdAt!: Date;

  @OneToMany(() => Reservation, (r) => r.slot, { cascade: false })
  reservations?: Reservation[];

  toType(
    activeCount: number,
    reservations: ReservationType[],
  ): {
    id: string;
    professionalId: string;
    professional: Professional;
    startsAt: string;
    status: SlotStatus;
    activeCount: number;
    reservations: ReservationType[];
  } {
    return {
      id: this.id,
      professionalId: this.professionalId,
      professional: this.professional as Professional,
      startsAt: this.startsAt.toISOString(),
      status: this.status,
      activeCount,
      reservations,
    };
  }
}
