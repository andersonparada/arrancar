import { and, asc, eq, inArray, isNull, or } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import type { EventoParaRegla } from '../../dominio/hechos/plan-de-hecho.js';
import type { EventosPorProcesar } from '../../aplicacion/puertos/puertos-de-hechos.js';
import { hechos } from './hechos.tablas.js';

/** El registro de eventos tiene seguridad por empresa (RLS): solo se ven los eventos de la empresa activa. */
export class EventosPorProcesarDrizzle implements EventosPorProcesar {
  async pendientes(nombres: readonly string[], limite: number): Promise<EventoParaRegla[]> {
    if (nombres.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select({
        id: registroDeEventos.id,
        nombre: registroDeEventos.nombre,
        version: registroDeEventos.version,
        datos: registroDeEventos.datos,
        ocurridoEn: registroDeEventos.ocurridoEn,
      })
      .from(registroDeEventos)
      .leftJoin(
        hechos,
        and(eq(hechos.eventoId, registroDeEventos.id), eq(hechos.empresaId, registroDeEventos.empresaId)),
      )
      .where(
        and(
          inArray(registroDeEventos.nombre, [...nombres]),
          or(isNull(hechos.eventoId), inArray(hechos.estado, ['pendiente', 'con_error'])),
        ),
      )
      .orderBy(asc(registroDeEventos.numero))
      .limit(limite);
    return filas.map((fila) => ({ ...fila, datos: fila.datos as object }));
  }
}
