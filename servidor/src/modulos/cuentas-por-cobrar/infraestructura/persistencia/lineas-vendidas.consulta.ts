import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import { lotes } from '../../../inventarios/infraestructura/persistencia/lotes.tablas.js';
import { movimientos } from '../../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import type { LineaVendida, SalidaDeUnaLinea } from '../../dominio/devolucion-de-venta.js';
import { DevolucionDeVentaInvalida } from '../../dominio/errores-de-devolucion-de-venta.js';
import { enDiezmilesimas } from '../../dominio/reparto-de-combo.js';
import { devolucionesDeVenta, lineasDeDevolucion } from './devoluciones-de-venta.tablas.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';

type Fila = typeof lineasDeVenta.$inferSelect;

async function yaDevuelto(ventaId: string) {
  const filas = await transaccionEnCurso()
    .select({
      lineaId: lineasDeDevolucion.lineaDeVentaId,
      cantidad: sql<string>`sum(${lineasDeDevolucion.cantidad})`,
      monto: sql<string>`sum(${lineasDeDevolucion.monto})`,
      sinConsumir: sql<string>`coalesce(sum(${lineasDeDevolucion.cantidad})
        filter (where ${lineasDeDevolucion.destinoDeReceta} is distinct from 'consumido'), 0)`,
    })
    .from(lineasDeDevolucion)
    .innerJoin(devolucionesDeVenta, eq(devolucionesDeVenta.id, lineasDeDevolucion.devolucionId))
    .where(and(eq(lineasDeDevolucion.ventaId, ventaId), eq(devolucionesDeVenta.estado, 'vigente')))
    .groupBy(lineasDeDevolucion.lineaDeVentaId);
  return new Map(filas.map((fila) => [fila.lineaId, fila]));
}

const devueltaDeLaSalida = sql<string>`(select coalesce(sum(devolucion.cantidad), 0) from ${movimientos} as devolucion
  where devolucion.movimiento_de_origen_id = ${movimientos.id} and devolucion.vigente and devolucion.tipo = 'entrada')`;

/** Los movimientos de las salidas de la venta, con las bodegas a la vista de quien opera (RLS por bodega). */
function movimientosDe(documentoIds: string[]) {
  return transaccionEnCurso()
    .select({
      id: movimientos.id,
      documentoId: movimientos.documentoId,
      articuloId: movimientos.articuloId,
      lineaDeOrigenId: movimientos.lineaDeOrigenId,
      loteId: movimientos.loteId,
      loteCodigo: lotes.codigo,
      cantidad: movimientos.cantidad,
      devuelta: devueltaDeLaSalida,
    })
    .from(movimientos)
    .innerJoin(bodegas, eq(bodegas.id, movimientos.bodegaId))
    .leftJoin(lotes, eq(lotes.id, movimientos.loteId))
    .where(inArray(movimientos.documentoId, documentoIds))
    .orderBy(asc(movimientos.secuencia));
}

type Movimiento = Awaited<ReturnType<typeof movimientosDe>>[number];

/** Las salidas anteriores a que el kardex anotara la línea se reconocen por documento y artículo, si no hay dudas. */
function salidasDe(linea: Fila, todas: readonly Fila[], delKardex: readonly Movimiento[]): SalidaDeUnaLinea[] {
  if (linea.estadoDeDescarga !== 'hecha') return [];
  const delDocumento = delKardex.filter((m) => m.documentoId === linea.documentoDeInventarioId);
  let propias = delDocumento.filter((m) => m.lineaDeOrigenId === linea.id);
  if (propias.length === 0) {
    const hermanas = todas.filter(
      (otra) => otra.documentoDeInventarioId === linea.documentoDeInventarioId && otra.articuloId === linea.articuloId,
    );
    propias = delDocumento.filter((m) => m.lineaDeOrigenId === null && m.articuloId === linea.articuloId);
    if (propias.length === 0 || hermanas.length > 1) {
      throw new DevolucionDeVentaInvalida(
        `No se sabe cuál salida del kardex es de «${linea.descripcion}»: corrija con un ajuste de inventario.`,
      );
    }
  }
  return propias.map((m) => ({
    movimientoId: m.id,
    loteId: m.loteId,
    loteCodigo: m.loteCodigo,
    articuloId: m.articuloId,
    cantidad: enDiezmilesimas(m.cantidad.replace('-', '')),
    devuelta: enDiezmilesimas(m.devuelta),
  }));
}

/** Las líneas de la venta con lo ya devuelto (solo lo vigente) y lo que salió del kardex por cada una. */
export async function lineasVendidasDe(ventaId: string): Promise<LineaVendida[]> {
  const filas = await transaccionEnCurso()
    .select()
    .from(lineasDeVenta)
    .where(eq(lineasDeVenta.ventaId, ventaId))
    .orderBy(asc(lineasDeVenta.orden));
  const documentos = filas.flatMap((f) => (f.estadoDeDescarga === 'hecha' ? [f.documentoDeInventarioId!] : []));
  const delKardex = documentos.length ? await movimientosDe(documentos) : [];
  const devuelto = await yaDevuelto(ventaId);
  return filas.map((fila) => aLineaVendida(fila, devuelto, salidasDe(fila, filas, delKardex)));
}

function aLineaVendida(
  fila: typeof lineasDeVenta.$inferSelect,
  devuelto: Awaited<ReturnType<typeof yaDevuelto>>,
  salidas: LineaVendida['salidas'],
): LineaVendida {
  const vuelto = devuelto.get(fila.id);
  return {
    lineaId: fila.id,
    lineaDeComboId: fila.lineaDeComboId,
    descripcion: fila.descripcion,
    tipo: fila.tipo,
    cantidad: enDiezmilesimas(fila.cantidad),
    totalCentavos: aCentavos(fila.total),
    claseFiscal: fila.claseFiscal,
    conceptoDeIngresoId: fila.conceptoDeIngresoId,
    estadoDeDescarga: fila.estadoDeDescarga,
    devueltaCantidad: enDiezmilesimas(vuelto?.cantidad ?? '0'),
    devueltaCentavos: aCentavos(vuelto?.monto ?? '0'),
    salidas,
    descarga: fila.descarga,
    devueltaSinConsumir: enDiezmilesimas(vuelto?.sinConsumir ?? '0'),
  };
}
