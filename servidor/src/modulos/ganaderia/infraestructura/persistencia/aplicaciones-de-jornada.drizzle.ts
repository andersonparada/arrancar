import { and, eq, isNull } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasAplicaciones } from '../../aplicacion/puertos/consultas-aplicaciones.js';
import type { EventoDeJornada, FuenteDeEventosDeJornada } from '../../aplicacion/puertos/eventos-de-jornadas.js';
import { aplicaciones } from './aplicaciones.tablas.js';

/**
 * Las aplicaciones capturadas en una jornada: eliminar la jornada las lleva con ella, cada una con su rastro en la
 * auditoría (`ganaderia.sanidad`). Las que descargaron inventario (GAN-10) no se borran: se anulan, y la base impide eliminar
 * una jornada que aún las tenga.
 */
export class AplicacionesDeJornadaDrizzle implements FuenteDeEventosDeJornada {
  readonly recurso = 'ganaderia.sanidad';
  readonly permiso = 'ganaderia.sanidad.eliminar';

  constructor(private readonly consultas: ConsultasAplicaciones) {}

  async eventos(jornadaId: string): Promise<EventoDeJornada[]> {
    const filas = await this.consultas.deLaJornada(jornadaId);
    return filas.map((dto) => ({ id: dto.id, dto }));
  }

  async eliminar(jornadaId: string): Promise<void> {
    await transaccionEnCurso()
      .delete(aplicaciones)
      .where(and(eq(aplicaciones.jornadaId, jornadaId), isNull(aplicaciones.documentoDeInventarioId)));
  }
}
