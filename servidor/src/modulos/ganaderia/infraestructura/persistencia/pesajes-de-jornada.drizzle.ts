import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasPesajes } from '../../aplicacion/puertos/consultas-pesajes.js';
import type { EventoDeJornada, FuenteDeEventosDeJornada } from '../../aplicacion/puertos/eventos-de-jornadas.js';
import { pesajes } from './pesajes.tablas.js';

/** Los pesajes capturados en una jornada: eliminar la jornada los lleva con ella, cada uno con su rastro en la auditoría. */
export class PesajesDeJornadaDrizzle implements FuenteDeEventosDeJornada {
  readonly recurso = 'ganaderia.pesajes';
  readonly permiso = 'ganaderia.pesajes.eliminar';

  constructor(private readonly consultas: ConsultasPesajes) {}

  async eventos(jornadaId: string): Promise<EventoDeJornada[]> {
    const filas = await this.consultas.deLaJornada(jornadaId);
    return filas.map((dto) => ({ id: dto.id, dto }));
  }

  async eliminar(jornadaId: string): Promise<void> {
    await transaccionEnCurso().delete(pesajes).where(eq(pesajes.jornadaId, jornadaId));
  }
}
