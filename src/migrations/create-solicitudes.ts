import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSolicitudes1780000000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE web_solicitudes (
        id CHAR(36) PRIMARY KEY,
        request_key CHAR(36) NOT NULL UNIQUE,
        payload_hash CHAR(64) NOT NULL,
        payload JSON NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('DROP TABLE web_solicitudes');
  }
}
