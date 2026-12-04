import 'reflect-metadata';
import { database } from './database';

async function run() {
  if (!database) throw new Error('DATABASE_URL requerida');
  await database.initialize();
  try {
    await database.runMigrations({ transaction: 'none' });
  } finally {
    await database.destroy();
  }
}

void run().catch(() => {
  process.stderr.write('La migración no se completó. Revisa la configuración y el estado de MariaDB.\n');
  process.exitCode = 1;
});
