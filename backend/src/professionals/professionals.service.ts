import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Professional } from './entities/professional.entity';

@Injectable()
export class ProfessionalsService {
  constructor(
    @InjectRepository(Professional)
    private readonly repo: Repository<Professional>,
  ) {}

  findAll(): Promise<Professional[]> {
    return this.repo.find({ order: { name: 'ASC' } });
  }
}
