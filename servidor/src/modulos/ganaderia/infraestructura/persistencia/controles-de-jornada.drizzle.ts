import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeLeche } from '../../aplicacion/puertos/consultas-de-leche.js';
import type { EventoDeJornada, FuenteDeEventosDeJornada } from '../../aplicacion/puertos/eventos-de-jornadas.js';
import { controlesLecheros } from './controles-lecheros.tablas.js';

/** Los controles lecheros capturados en una jornada: eliminar la jornada los lleva con ella, cada uno con su rastro en la auditoría. */
export class ControlesLecherosDeJornadaDrizzle implements FuenteDeEventosDeJornada {
  readonly recurso = 'ganaderia.leche';
  readonly permiso = 'ganaderia.leche.eliminar';

  constructor(private readonly consultas: ConsultasDeLeche) {}

  async eventos(jornadaId: string): Promise<EventoDeJornada[]> {
    const filas = await this.consultas.controlesDeLaJornada(jornadaId);
    return filas.map((dto) => ({ id: dto.id, dto }));
  }

  async eliminar(jornadaId: string): Promise<void> {
    await transaccionEnCurso().delete(controlesLecheros).where(eq(controlesLecheros.jornadaId, jornadaId));
  }
}
