import { EVENTOS_DE_CLASIFICACION } from '../../dominio/hechos/movimientos-de-la-linea.js';
import { and, asc, eq, gt, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import type { EventoParaRegla } from '../../dominio/hechos/plan-de-hecho.js';
import { RESUELTO_A_MANO, type EstadoDeHecho } from '../../dominio/hechos/estado-de-hecho.js';
import {
  LLAVES_DEL_DOCUMENTO,
  type EventoConEstado,
  type EventosPorProcesar,
} from '../../aplicacion/puertos/puertos-de-hechos.js';
import { hechos } from './hechos.tablas.js';

const comoEvento = (fila: Omit<EventoParaRegla, 'datos'> & { datos: unknown }): EventoParaRegla => ({
  id: fila.id,
  numero: fila.numero,
  nombre: fila.nombre,
  version: fila.version,
  datos: fila.datos as object,
  ocurridoEn: fila.ocurridoEn,
  aperturaVista: fila.aperturaVista,
});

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

  async queMencionan(nombres: readonly string[], documentoId: string): Promise<EventoConEstado[]> {
    if (nombres.length === 0) return [];
    return this.conEstado(nombres, sql`strpos(${registroDeEventos.datos}::text, ${documentoId}) > 0`);
  }

  /** Todos los que llevan el documento en la llave exacta de sus datos, con el estado de su hecho. */
  deDocumento(nombres: readonly string[], documentoId: string): Promise<EventoConEstado[]> {
    return this.deDocumentos(nombres, [documentoId]);
  }

  async deDocumentos(nombres: readonly string[], documentoIds: readonly string[]): Promise<EventoConEstado[]> {
    if (nombres.length === 0 || documentoIds.length === 0) return [];
    const ids = [...new Set(documentoIds)];
    const llaves = LLAVES_DEL_DOCUMENTO.map((llave) => inArray(sql`${registroDeEventos.datos}->>${llave}`, ids));
    return this.conEstado(nombres, or(...llaves));
  }

  async porIds(ids: readonly string[]): Promise<EventoParaRegla[]> {
    if (ids.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select()
      .from(registroDeEventos)
      .where(inArray(registroDeEventos.id, [...new Set(ids)]))
      .orderBy(asc(registroDeEventos.numero));
    return filas.map((fila) => comoEvento(fila));
  }

  async conDato(nombres: readonly string[], dato: { llave: string; valor: string }): Promise<EventoConEstado[]> {
    if (nombres.length === 0) return [];
    return this.conEstado(nombres, sql`${registroDeEventos.datos}->>${dato.llave} = ${dato.valor}`);
  }

  async clasificacionesDeLaLinea(lineaId: string): Promise<EventoParaRegla[]> {
    const { datos } = registroDeEventos;
    const enLaRaiz = sql`${datos}->>'lineaId' = ${lineaId}`;
    const enSuCompra = sql`${datos}->'compra'->>'lineaId' = ${lineaId}`;
    const enLosCostos = sql`${datos}->'costos' @> ${JSON.stringify([{ compra: { lineaId } }])}::jsonb`;
    const filas = await this.seleccionar(EVENTOS_DE_CLASIFICACION, or(enLaRaiz, enSuCompra, enLosCostos));
    return filas.map((fila) => comoEvento(fila));
  }

  private async conEstado(nombres: readonly string[], filtro?: SQL): Promise<EventoConEstado[]> {
    const filas = await this.seleccionar(nombres, filtro);
    return filas.map((fila) => ({
      evento: comoEvento(fila),
      estado: fila.estado as EstadoDeHecho | null,
      errorCodigo: fila.errorCodigo,
      resueltoAMano: fila.errorDetalle?.startsWith(RESUELTO_A_MANO) ?? false,
    }));
  }

  private async consultar(nombres: readonly string[], filtro?: SQL, limite?: number): Promise<EventoParaRegla[]> {
    if (nombres.length === 0) return [];
    const consulta = this.sinResolver(nombres, filtro);
    const filas = await (limite === undefined ? consulta : consulta.limit(limite));
    return filas.map((fila) => comoEvento(fila));
  }

  private sinResolver(nombres: readonly string[], filtro?: SQL) {
    const sinResolver = or(isNull(hechos.eventoId), inArray(hechos.estado, ['pendiente', 'con_error']));
    return this.seleccionar(nombres, and(sinResolver, filtro));
  }

  private seleccionar(nombres: readonly string[], filtro?: SQL) {
    return transaccionEnCurso()
      .select({
        id: registroDeEventos.id,
        numero: registroDeEventos.numero,
        nombre: registroDeEventos.nombre,
        version: registroDeEventos.version,
        datos: registroDeEventos.datos,
        ocurridoEn: registroDeEventos.ocurridoEn,
        estado: hechos.estado,
        errorCodigo: hechos.errorCodigo,
        errorDetalle: hechos.errorDetalle,
        aperturaVista: hechos.aperturaVista,
      })
      .from(registroDeEventos)
      .leftJoin(
        hechos,
        and(eq(hechos.eventoId, registroDeEventos.id), eq(hechos.empresaId, registroDeEventos.empresaId)),
      )
      .where(and(inArray(registroDeEventos.nombre, [...nombres]), filtro))
      .orderBy(asc(registroDeEventos.numero));
  }
}
