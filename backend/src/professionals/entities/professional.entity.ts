import {
  Column,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Slot } from '../../slots/entities/slot.entity';

@Entity('professionals')
@Index('uq_professionals_name', ['name'], { unique: true })
export class Professional {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar' })
  name!: string;

  @Column({ type: 'varchar' })
  specialty!: string;

  @OneToMany(() => Slot, (slot) => slot.professional)
  slots?: Slot[];
}
