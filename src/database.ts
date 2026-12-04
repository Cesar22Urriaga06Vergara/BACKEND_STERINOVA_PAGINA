import { DataSource } from 'typeorm';
import { CreateSolicitudes1780000000000 } from './migrations/create-solicitudes';

const url = process.env.DATABASE_URL?.trim();
export const database = url ? new DataSource({
  type: 'mariadb',
  url,
  database: process.env.DATABASE_NAME || 'pagina',
  synchronize: false,
  migrationsRun: false,
  migrations: [CreateSolicitudes1780000000000],
}) : undefined;
