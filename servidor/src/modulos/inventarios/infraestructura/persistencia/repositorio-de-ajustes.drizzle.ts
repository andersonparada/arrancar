import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { and, asc, eq } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AjusteGuardado,
  AprobacionDeAjuste,
  CambioDeEstadoDeAjuste,
  CorreccionDeLinea,
  CostoDeLinea,
  LineaDeAjusteGuardada,
  RepartoDeMerma,
  RepositorioDeAjustes,
} from '../../aplicacion/puertos/repositorio-de-ajustes.js';
import { aCentavosEnteros, aDiezmilesimas, deCentavosEnteros, deDiezmilesimas } from '../../dominio/decimales.js';
import { ajustes } from './ajustes.tablas.js';
import { documentos } from './documentos.tablas.js';
import { lineasDeAjuste } from './lineas-de-ajuste.tablas.js';

type FilaDeLinea = typeof lineasDeAjuste.$inferSelect;

function aLinea(fila: FilaDeLinea): LineaDeAjusteGuardada {
  return {
    id: fila.id,
    orden: fila.orden,
    articuloId: fila.articuloId,
    loteId: fila.loteId,
    cantidad: aDiezmilesimas(fila.cantidad),
    causa: fila.causa,
    movimientoDeOrigenId: fila.movimientoDeOrigenId,
    soporteNumero: fila.soporteNumero,
    soporteArchivoId: fila.soporteArchivoId,
    soporteFecha: fila.soporteFecha,
    costoTotal: fila.costoTotal === null ? null : aCentavosEnteros(fila.costoTotal),
    requiereFactura: fila.requiereFactura,
    observacion: fila.observacion,
  };
}

function filaDeLinea(ajusteId: string, linea: LineaDeAjusteGuardada) {
  const { cantidad, costoTotal, ...resto } = linea;
  return {
    ...resto,
    ajusteId,
    empresaId: deLaTransaccion.empresa(),
    cantidad: deDiezmilesimas(cantidad),
    costoTotal: costoTotal === null ? null : deCentavosEnteros(costoTotal),
  };
}

const aprobacionDe = ({ aprobadoPor, aprobadoEn }: typeof ajustes.$inferSelect) =>
  aprobadoPor && aprobadoEn ? { usuarioId: aprobadoPor, ahora: aprobadoEn } : undefined;

/**
 * Los ajustes y sus líneas. La tabla `ajustes` tiene seguridad por empresa y por bodega (RLS): `buscar` no encuentra
 * los de una bodega que el usuario no ve, y las líneas se leen siempre unidas a su ajuste.
 */
export class RepositorioDeAjustesDrizzle implements RepositorioDeAjustes {
  async agregar(ajuste: AjusteGuardado): Promise<void> {
    const { lineas, creadoPor: _creadoPor, aprobacion, ...cabecera } = ajuste;
    const aprobado = aprobacion && { aprobadoEn: aprobacion.ahora, aprobadoPor: aprobacion.usuarioId };
    await transaccionEnCurso()
      .insert(ajustes)
      .values({ ...cabecera, ...aprobado, empresaId: deLaTransaccion.empresa() });
    await transaccionEnCurso()
      .insert(lineasDeAjuste)
      .values(lineas.map((linea) => filaDeLinea(ajuste.id, linea)));
  }

  async buscar(id: string, opciones: { bloquear?: boolean } = {}): Promise<AjusteGuardado | null> {
    const consulta = transaccionEnCurso().select().from(ajustes).where(eq(ajustes.id, id));
    const [fila] = await (opciones.bloquear ? consulta.for('update') : consulta);
    if (!fila) return null;
    const lineas = await transaccionEnCurso()
      .select()
      .from(lineasDeAjuste)
      .where(eq(lineasDeAjuste.ajusteId, id))
      .orderBy(asc(lineasDeAjuste.orden));
    const { numero, fecha, bodegaId, origen, conteoId, estado, creadoPor, observaciones } = fila;
    const cabecera = { id, numero, fecha, bodegaId, origen, conteoId, estado, creadoPor, observaciones };
    return { ...cabecera, aprobacion: aprobacionDe(fila), lineas: lineas.map(aLinea) };
  }

  async aprobar(id: string, { usuarioId, ahora, porElDueno = false }: AprobacionDeAjuste): Promise<void> {
    await transaccionEnCurso()
      .update(ajustes)
      .set({ estado: 'aprobado', aprobadoEn: ahora, aprobadoPor: usuarioId, aprobadoPorElDueno: porElDueno })
      .where(eq(ajustes.id, id));
  }

  async rechazar(id: string, { usuarioId, ahora, motivo }: CambioDeEstadoDeAjuste): Promise<void> {
    await transaccionEnCurso()
      .update(ajustes)
      .set({ estado: 'rechazado', rechazadoEn: ahora, rechazadoPor: usuarioId, motivoDeRechazo: motivo })
      .where(eq(ajustes.id, id));
  }

  async anular(id: string, { usuarioId, ahora, motivo }: CambioDeEstadoDeAjuste): Promise<void> {
    await transaccionEnCurso()
      .update(ajustes)
      .set({ estado: 'anulado', anuladoEn: ahora, anuladoPor: usuarioId, motivoDeAnulacion: motivo })
      .where(eq(ajustes.id, id));
  }

  async completarLinea(lineaId: string, { costoTotal, ...resto }: CostoDeLinea): Promise<void> {
    await transaccionEnCurso()
      .update(lineasDeAjuste)
      .set({ costoTotal: deCentavosEnteros(costoTotal), ...resto })
      .where(eq(lineasDeAjuste.id, lineaId));
  }

  async ponerSoporte(lineaId: string, archivoId: string | null): Promise<void> {
    await transaccionEnCurso()
      .update(lineasDeAjuste)
      .set({ soporteArchivoId: archivoId })
      .where(eq(lineasDeAjuste.id, lineaId));
  }

  async corregirLinea(
    { ajusteId, lineaId }: { ajusteId: string; lineaId: string },
    { costoTotal, ...cambio }: CorreccionDeLinea,
  ): Promise<void> {
    const cambiadas = await transaccionEnCurso()
      .update(lineasDeAjuste)
      .set({ ...cambio, costoTotal: costoTotal === null ? null : deCentavosEnteros(costoTotal) })
      .where(and(eq(lineasDeAjuste.ajusteId, ajusteId), eq(lineasDeAjuste.id, lineaId)))
      .returning({ id: lineasDeAjuste.id });
    if (cambiadas.length === 0) throw new RecursoNoEncontrado('La línea del ajuste');
  }

  async repartirMerma(ajusteId: string, { cambios, nuevas }: RepartoDeMerma): Promise<void> {
    for (const { id, cantidad, causa } of cambios) {
      await transaccionEnCurso()
        .update(lineasDeAjuste)
        .set({ cantidad: deDiezmilesimas(cantidad), causa })
        .where(and(eq(lineasDeAjuste.ajusteId, ajusteId), eq(lineasDeAjuste.id, id)));
    }
    if (nuevas.length === 0) return;
    await transaccionEnCurso()
      .insert(lineasDeAjuste)
      .values(nuevas.map((linea) => filaDeLinea(ajusteId, linea)));
  }

  async documentoDelAjuste(ajusteId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: documentos.id })
      .from(documentos)
      .where(eq(documentos.ajusteId, ajusteId));
    return fila?.id ?? null;
  }
}
