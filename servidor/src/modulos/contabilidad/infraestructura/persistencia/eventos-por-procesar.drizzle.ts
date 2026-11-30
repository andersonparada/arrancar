import { and, asc, eq, gt, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import type { EventoParaRegla } from '../../dominio/hechos/plan-de-hecho.js';
import type { EventosPorProcesar } from '../../aplicacion/puertos/puertos-de-hechos.js';
import { hechos } from './hechos.tablas.js';

/** El registro de eventos tiene seguridad por empresa (RLS): solo se ven los eventos de la empresa activa. */
export class EventosPorProcesarDrizzle implements EventosPorProcesar {
  pendientes(nombres: readonly string[], opciones: { limite: number; despuesDe?: number }): Promise<EventoParaRegla[]> {
    const { limite, despuesDe } = opciones;
    const filtro = despuesDe === undefined ? undefined : gt(registroDeEventos.numero, despuesDe);
    return this.consultar(nombres, filtro, limite);
  }

  /** Busca el id como texto dentro de los datos: cada regla lo guarda en su propio campo y luego confirma el origen. */
  pendientesDeDocumento(nombres: readonly string[], documentoId: string): Promise<EventoParaRegla[]> {
    return this.consultar(nombres, sql`strpos(${registroDeEventos.datos}::text, ${documentoId}) > 0`);
  }

  private async consultar(nombres: readonly string[], filtro?: SQL, limite?: number): Promise<EventoParaRegla[]> {
    if (nombres.length === 0) return [];
    const consulta = this.sinResolver(nombres, filtro);
    const filas = await (limite === undefined ? consulta : consulta.limit(limite));
    return filas.map((fila) => ({ ...fila, datos: fila.datos as object }));
  }

  private sinResolver(nombres: readonly string[], filtro?: SQL) {
    const resueltos = or(isNull(hechos.eventoId), inArray(hechos.estado, ['pendiente', 'con_error']));
    return transaccionEnCurso()
      .select({
        id: registroDeEventos.id,
        numero: registroDeEventos.numero,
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
      .where(and(inArray(registroDeEventos.nombre, [...nombres]), resueltos, filtro))
      .orderBy(asc(registroDeEventos.numero));
  }
}
