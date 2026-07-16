import { Column, Entity, PrimaryColumn } from 'typeorm';

export const SETTINGS_ENTITY = 'settings';

@Entity(SETTINGS_ENTITY)
export class Settings {
  @PrimaryColumn({ type: 'varchar', default: 'singleton' })
  id!: string;

  @Column({ type: 'varchar', default: '20:00' })
  autoUpdateHour!: string;

  @Column({ type: 'varchar', default: '09:00' })
  workStart!: string;

  @Column({ type: 'varchar', default: '18:00' })
  workEnd!: string;
}
