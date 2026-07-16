import {
  Inject,
  Injectable,
  Logger,
  OnModuleInit,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { Settings as SettingsType } from '@shared/types';
import { Settings } from './entities/settings.entity';
import { SlotsService } from '../slots/slots.service';

const SETTINGS_ID = 'singleton';
const CRON_NAME = 'auto-update-slots';
const DEFAULTS: Pick<SettingsType, 'autoUpdateHour' | 'workStart' | 'workEnd'> = {
  autoUpdateHour: '20:00',
  workStart: '09:00',
  workEnd: '18:00',
};

@Injectable()
export class SettingsService implements OnModuleInit {
  private readonly logger = new Logger(SettingsService.name);

  constructor(
    @InjectRepository(Settings)
    private readonly repo: Repository<Settings>,
    private readonly schedulerRegistry: SchedulerRegistry,
    @Inject(forwardRef(() => SlotsService))
    private readonly slotsService: SlotsService,
  ) {}

  async onModuleInit(): Promise<void> {
    const settings = await this.getOrCreate();
    this.registerCron(settings.autoUpdateHour);
  }

  async get(): Promise<SettingsType> {
    return this.getOrCreate();
  }

  async update(patch: Partial<SettingsType>): Promise<SettingsType> {
    const current = await this.getOrCreate();
    const next: SettingsType = {
      ...current,
      ...patch,
    };
    await this.repo.save(next);

    if (patch.autoUpdateHour && patch.autoUpdateHour !== current.autoUpdateHour) {
      this.registerCron(next.autoUpdateHour);
    }

    return next;
  }

  private async getOrCreate(): Promise<SettingsType> {
    const found = await this.repo.findOne({ where: { id: SETTINGS_ID } });
    if (found) {
      return {
        id: found.id,
        autoUpdateHour: found.autoUpdateHour,
        workStart: found.workStart,
        workEnd: found.workEnd,
      };
    }
    const created = this.repo.create({ id: SETTINGS_ID, ...DEFAULTS });
    const saved = await this.repo.save(created);
    return {
      id: saved.id,
      autoUpdateHour: saved.autoUpdateHour,
      workStart: saved.workStart,
      workEnd: saved.workEnd,
    };
  }

  private registerCron(hhmm: string): void {
    const parsed = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
    if (!parsed) {
      this.logger.warn(`Invalid autoUpdateHour "${hhmm}", skipping cron.`);
      return;
    }
    const hour = Number(parsed[1]);
    const minute = Number(parsed[2]);

    if (this.schedulerRegistry.doesExist('cron', CRON_NAME)) {
      this.schedulerRegistry.deleteCronJob(CRON_NAME);
    }

    const expression = `0 ${minute} ${hour} * * *`;
    const job = new CronJob(expression, () => {
      this.slotsService
        .runDailyJob()
        .then((result) => {
          this.logger.log(
            `Daily job: pending→missing=${result.updatedPending}, reserved→done=${result.updatedReserved}`,
          );
        })
        .catch((err: unknown) => {
          this.logger.error('Daily job failed', err as Error);
        });
    });
    this.schedulerRegistry.addCronJob(CRON_NAME, job);
    job.start();
  }
}
