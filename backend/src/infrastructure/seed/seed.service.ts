import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Professional } from '../../professionals/entities/professional.entity';

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectRepository(Professional)
    private readonly professionals: Repository<Professional>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const seeds = [
      { name: 'Dra. María González', specialty: 'Cardiología' },
      { name: 'Dr. Juan Pérez', specialty: 'Clínica Médica' },
    ];
    let inserted = 0;
    for (const seed of seeds) {
      const existing = await this.professionals.findOne({
        where: { name: seed.name },
      });
      if (!existing) {
        await this.professionals.save(this.professionals.create(seed));
        inserted++;
      }
    }
    if (inserted > 0) {
      this.logger.log(`Seeded ${inserted} professionals.`);
    }
  }
}
