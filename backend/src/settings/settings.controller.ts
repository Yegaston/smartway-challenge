import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Settings } from '@shared/types';
import { SettingsService } from './settings.service';
import { UpdateSettingsDto } from './dto/update-settings.dto';

@ApiTags('settings')
@Controller('settings')
export class SettingsController {
  constructor(private readonly service: SettingsService) {}

  @Get()
  get(): Promise<Settings> {
    return this.service.get();
  }

  @Patch()
  update(@Body() dto: UpdateSettingsDto): Promise<Settings> {
    const patch: Partial<Settings> = {};
    if (dto.autoUpdateHour !== undefined) patch.autoUpdateHour = dto.autoUpdateHour;
    if (dto.workStart !== undefined) patch.workStart = dto.workStart;
    if (dto.workEnd !== undefined) patch.workEnd = dto.workEnd;
    return this.service.update(patch);
  }
}
