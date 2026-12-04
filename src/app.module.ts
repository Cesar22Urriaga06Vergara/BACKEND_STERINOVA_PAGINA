import { Controller, Get, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CatalogController } from './catalog.controller';
import { SolicitudesController } from './solicitudes.controller';

@ApiTags('Estado')
@Controller('health')
class HealthController {
  @Get()
  health() {
    return { status: 'ok', service: 'sterinova-web-api' };
  }
}

@Module({ controllers: [HealthController, CatalogController, SolicitudesController] })
export class AppModule {}
