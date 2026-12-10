import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDeDiagnosticos,
  ConsultasDeServicios,
} from '../../aplicacion/puertos/consultas-de-reproduccion.js';
import type { EventoDeJornada, FuenteDeEventosDeJornada } from '../../aplicacion/puertos/eventos-de-jornadas.js';
import { diagnosticos, servicios } from './servicios.tablas.js';

/**
 * Los servicios capturados en una jornada: eliminar la jornada los lleva con ella, cada uno con su rastro en la
 * auditoría (`ganaderia.reproduccion`) y exigiendo `ganaderia.reproduccion.eliminar`.
 */
export class ServiciosDeJornadaDrizzle implements FuenteDeEventosDeJornada {
  readonly recurso = 'ganaderia.reproduccion';
  readonly permiso = 'ganaderia.reproduccion.eliminar';

  constructor(private readonly consultas: ConsultasDeServicios) {}

  async eventos(jornadaId: string): Promise<EventoDeJornada[]> {
    const filas = await this.consultas.deLaJornada(jornadaId);
    return filas.map((dto) => ({ id: dto.id, dto }));
  }

  async eliminar(jornadaId: string): Promise<void> {
    await transaccionEnCurso().delete(servicios).where(eq(servicios.jornadaId, jornadaId));
  }
}

/** Los diagnósticos capturados en una jornada (la palpación de la manga). */
export class DiagnosticosDeJornadaDrizzle implements FuenteDeEventosDeJornada {
  readonly recurso = 'ganaderia.reproduccion';
  readonly permiso = 'ganaderia.reproduccion.eliminar';

  constructor(private readonly consultas: ConsultasDeDiagnosticos) {}

  async eventos(jornadaId: string): Promise<EventoDeJornada[]> {
    const filas = await this.consultas.deLaJornada(jornadaId);
    return filas.map((dto) => ({ id: dto.id, dto }));
  }

  async eliminar(jornadaId: string): Promise<void> {
    await transaccionEnCurso().delete(diagnosticos).where(eq(diagnosticos.jornadaId, jornadaId));
  }
}
