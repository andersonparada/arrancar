import { count, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { EventoDeJornada, FuenteDeEventosDeJornada } from '../../aplicacion/puertos/eventos-de-jornadas.js';
import { JornadaConConteos } from '../../dominio/errores-de-conteos.js';
import { conteos } from './conteos.tablas.js';

/**
 * Los conteos de una jornada no se eliminan con ella: un conteo se anula, con su rastro. Una jornada que los tiene no
 * se elimina (la transacción se deshace entera); se anulan los conteos y la jornada se queda como registro.
 */
export class ConteosDeJornadaDrizzle implements FuenteDeEventosDeJornada {
  readonly recurso = 'ganaderia.conteos';
  readonly permiso = 'ganaderia.conteos.anular';

  /** @throws JornadaConConteos si la jornada tiene algún conteo. */
  async eventos(jornadaId: string): Promise<EventoDeJornada[]> {
    const [fila] = await transaccionEnCurso()
      .select({ n: count() })
      .from(conteos)
      .where(eq(conteos.jornadaId, jornadaId));
    if ((fila?.n ?? 0) > 0) throw new JornadaConConteos('La jornada tiene conteos: anúlelos, no se eliminan.');
    return [];
  }

  async eliminar(): Promise<void> {
    // Nunca llega aquí con conteos: `eventos` lo impide.
  }
}
