import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { database } from './database';

async function bootstrap() {
  if (database) await database.initialize();
  const app = await NestFactory.create(AppModule);
  app.getHttpServer().once('close', () => {
    if (database?.isInitialized) void database.destroy();
  });
  app.enableShutdownHooks();
  app.setGlobalPrefix('api/v1');
  app.enableCors({ origin: process.env.FRONTEND_ORIGIN ?? 'http://127.0.0.1:3000' });
  const spec = new DocumentBuilder().setTitle('Sterinova Web API').setVersion('1.0').build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, spec));
  await app.listen(Number(process.env.PORT ?? 3001), process.env.HOST ?? '127.0.0.1');
}

void bootstrap().catch(async () => {
  if (database?.isInitialized) await database.destroy();
  process.stderr.write('No se pudo iniciar la API. Revisa el puerto y la conexión a MariaDB.\n');
  process.exitCode = 1;
});
