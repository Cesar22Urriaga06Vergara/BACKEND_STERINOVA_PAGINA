import { BadRequestException, ConflictException, Controller, Headers, HttpException, HttpStatus, Post, Req, Res, ServiceUnavailableException, Body } from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { createHash, randomUUID } from 'node:crypto';
import { database } from './database';

const uuid = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
const intereses = ['esterilizacion-eto','esterilizacion-vapor','lavanderia-farmaceutica','equipos-para-centrales','catalogo'];
const metodos = ['EtO','Vapor','Por definir'];
type RequestAddress = { ip?: string; socket: { remoteAddress?: string } };
type Status = { status(code: number): unknown };
type StoredRequest = { id: string; payload_hash: string };

function validate(body: unknown) {
  const value = body !== null && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : {};
  const errors: Record<string, string> = {};
  const field = (name: string, max: number, required = true) => {
    const input = value[name];
    const text = typeof input === 'string' ? input.trim() : '';
    if ((required && !text) || text.length > max || (input != null && typeof input !== 'string')) {
      errors[name] = 'Revisa este campo.';
    }
    return text;
  };
  const origen = field('origen', 20);
  const nombre = field('nombre', 120);
  const email = field('email', 254);
  const telefono = field('telefono', 35, false);
  const empresa = field('empresa', 140, false);
  const servicio = field('servicio', 80, false);
  const mensaje = field('mensaje', 2500, origen === 'contacto');
  if (!['contacto','configurador'].includes(origen)) errors.origen = 'Origen inválido.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Escribe un correo válido.';
  if (telefono && !/^[+\d ().-]{5,35}$/.test(telefono)) errors.telefono = 'Escribe un teléfono válido.';
  if (servicio && !intereses.includes(servicio)) errors.servicio = 'Selecciona un servicio disponible.';
  const equipo = origen === 'configurador' ? {
    metodo: field('metodo', 30), capacidad: field('capacidad', 140),
    puertas: field('puertas', 80), automatizacion: field('automatizacion', 80),
  } : undefined;
  if (equipo && !metodos.includes(equipo.metodo)) errors.metodo = 'Selecciona un método disponible.';
  if (Object.keys(errors).length) throw new BadRequestException({ message: 'Revisa los campos.', errors });
  return { origen, nombre, email, telefono, empresa, servicio, mensaje, equipo };
}

@ApiTags('Solicitudes')
@Controller('solicitudes')
export class SolicitudesController {
  private window = 0;
  private readonly attempts = new Map<string, number>();

  @Post()
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async create(@Body() body: unknown, @Headers('idempotency-key') key: string | undefined,
    @Req() req: RequestAddress, @Res({ passthrough: true }) response: Status) {
    const window = Math.floor(Date.now() / 60_000);
    if (window !== this.window) {
      this.window = window;
      this.attempts.clear();
    }
    const ip = req.ip || req.socket.remoteAddress || 'local';
    const count = this.attempts.get(ip) ?? 0;
    if (count >= 12 || (count === 0 && this.attempts.size >= 5000)) {
      throw new HttpException('Demasiadas solicitudes. Inténtalo en un minuto.', HttpStatus.TOO_MANY_REQUESTS);
    }
    this.attempts.set(ip, count + 1);
    if (!key || !uuid.test(key)) throw new BadRequestException('Falta un identificador válido de envío.');
    const payload = JSON.stringify(validate(body));
    if (process.env.SOLICITUDES_HABILITADAS !== 'true' || !database?.isInitialized) {
      if (process.env.SOLICITUDES_MODO_REVISION === 'true' && process.env.SOLICITUDES_HABILITADAS !== 'true') {
        response.status(202);
        return { estado: 'validada', modo: 'revision' };
      }
      throw new ServiceUnavailableException('El formulario no está habilitado. Puedes usar el correo de contacto.');
    }
    const digest = createHash('sha256').update(payload).digest('hex');
    return database.transaction(async manager => {
      const id = randomUUID();
      await manager.query(
        'INSERT INTO web_solicitudes (id, request_key, payload_hash, payload) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE request_key = request_key',
        [id, key.toLowerCase(), digest, payload],
      );
      const [stored] = await manager.query<StoredRequest[]>(
        'SELECT id, payload_hash FROM web_solicitudes WHERE request_key = ?', [key.toLowerCase()],
      );
      if (stored.payload_hash !== digest) throw new ConflictException('Este identificador ya se usó con otros datos.');
      response.status(stored.id === id ? 201 : 200);
      return { estado: 'registrada', id: stored.id };
    });
  }
}
