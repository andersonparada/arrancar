import { and, eq, inArray, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { EstimacionGuardada, RenglonSinPrecio } from '../../aplicacion/puertos/entradas-por-facturar.js';
import type { SaldoDeEntrada } from '../../dominio/devolucion-por-facturar.js';
import { aCentavosEnteros, aDiezmilesimas, deCentavosEnteros, deDiezmilesimas } from '../../dominio/decimales.js';
import { agrupar } from './agrupar.js';
import { documentos } from './documentos.tablas.js';
import { cierresDeEntradasPorFacturar } from './bajas.tablas.js';
import { renglonesDeFacturasDeEntradas } from './ligas.tablas.js';
import { movimientos } from './movimientos.tablas.js';
import { entradasPorFacturar, renglonesSinPrecio } from './por-facturar.tablas.js';

/** Lo ya ligado a facturas de cada movimiento, contando solo lo vigente. */
const ligadoDe = (movimientosDeEntrada: string[]) =>
  transaccionEnCurso()
    .select({
      movimientoId: renglonesDeFacturasDeEntradas.movimientoId,
      cantidad: sql<string>`sum(${renglonesDeFacturasDeEntradas.cantidad})`,
      costo: sql<string>`sum(${renglonesDeFacturasDeEntradas.costoRecibido})`,
    })
    .from(renglonesDeFacturasDeEntradas)
    .where(
      and(
        inArray(renglonesDeFacturasDeEntradas.movimientoId, movimientosDeEntrada),
        eq(renglonesDeFacturasDeEntradas.vigente, true),
      ),
    )
    .groupBy(renglonesDeFacturasDeEntradas.movimientoId);

/** Lo dado de baja de cada movimiento, contando solo lo vigente. */
const dadoDeBajaDe = (movimientosDeEntrada: string[]) =>
  transaccionEnCurso()
    .select({
      movimientoId: cierresDeEntradasPorFacturar.movimientoId,
      cantidad: sql<string>`sum(${cierresDeEntradasPorFacturar.cantidad})`,
      costo: sql<string>`sum(${cierresDeEntradasPorFacturar.monto})`,
    })
    .from(cierresDeEntradasPorFacturar)
    .where(
      and(
        inArray(cierresDeEntradasPorFacturar.movimientoId, movimientosDeEntrada),
        eq(cierresDeEntradasPorFacturar.vigente, true),
      ),
    )
    .groupBy(cierresDeEntradasPorFacturar.movimientoId);

async function ligadoYDeBaja(movimientosDeEntrada: string[]) {
  return { ligado: await ligadoDe(movimientosDeEntrada), deBaja: await dadoDeBajaDe(movimientosDeEntrada) };
}

type Sumas = Awaited<ReturnType<typeof ligadoYDeBaja>> & { devueltas: Awaited<ReturnType<typeof devoluciones>> };

function saldoDe(movimiento: typeof movimientos.$inferSelect, sumas: Sumas): SaldoDeEntrada {
  const devuelta = sumas.devueltas.find((d) => d.origen === movimiento.id);
  const ligada = sumas.ligado.find((l) => l.movimientoId === movimiento.id);
  const deBaja = sumas.deBaja.find((b) => b.movimientoId === movimiento.id);
  return {
    movimientoId: movimiento.id,
    articuloId: movimiento.articuloId,
    loteId: movimiento.loteId,
    cantidad: aDiezmilesimas(movimiento.cantidad),
    devuelta: aDiezmilesimas(devuelta?.cantidad ?? '0'),
    ligada: aDiezmilesimas(ligada?.cantidad ?? '0'),
    deBaja: aDiezmilesimas(deBaja?.cantidad ?? '0'),
    costoCentavos: aCentavosEnteros(movimiento.costoTotal),
    costoQuitado: [devuelta, ligada, deBaja].reduce((suma, fila) => suma + aCentavosEnteros(fila?.costo ?? '0'), 0n),
  };
}

/** Lo devuelto de cada movimiento de una entrada, contando solo las devoluciones vigentes. */
function devoluciones(movimientosDeEntrada: string[]) {
  return transaccionEnCurso()
    .select({
      origen: movimientos.movimientoDeOrigenId,
      cantidad: sql<string>`sum(-${movimientos.cantidad})`,
      costo: sql<string>`coalesce(sum(${movimientos.montoDeNota}), 0)`,
    })
    .from(movimientos)
    .innerJoin(documentos, eq(documentos.id, movimientos.documentoId))
    .where(
      and(
        inArray(movimientos.movimientoDeOrigenId, movimientosDeEntrada),
        eq(documentos.clase, 'devolucion_por_facturar'),
        eq(documentos.estado, 'vigente'),
        eq(movimientos.vigente, true),
      ),
    )
    .groupBy(movimientos.movimientoDeOrigenId);
}

const aCentavos = (valor: bigint | null) => (valor === null ? null : deCentavosEnteros(valor));

export class RenglonesPorFacturarDrizzle {
  async saldos(documentoId: string): Promise<SaldoDeEntrada[]> {
    return (await this.saldosDe([documentoId])).get(documentoId) ?? [];
  }

  /** Los saldos de varias entradas de una vez, por documento. */
  async saldosDe(documentoIds: readonly string[]): Promise<Map<string, SaldoDeEntrada[]>> {
    const entradas = await transaccionEnCurso()
      .select({ movimiento: movimientos })
      .from(movimientos)
      .innerJoin(documentos, eq(documentos.id, movimientos.documentoId))
      .where(
        and(inArray(documentos.id, [...documentoIds]), eq(movimientos.vigente, true), eq(movimientos.tipo, 'entrada')),
      )
      .orderBy(movimientos.secuencia);
    if (entradas.length === 0) return new Map();
    const ids = entradas.map((e) => e.movimiento.id);
    const sumas = { devueltas: await devoluciones(ids), ...(await ligadoYDeBaja(ids)) };
    return agrupar(
      entradas,
      (e) => e.movimiento.documentoId,
      (e) => saldoDe(e.movimiento, sumas),
    );
  }

  async agregarEstimaciones(estimaciones: readonly EstimacionGuardada[]): Promise<void> {
    if (estimaciones.length === 0) return;
    await transaccionEnCurso()
      .insert(entradasPorFacturar)
      .values(
        estimaciones.map((estimacion) => ({
          ...estimacion,
          empresaId: deLaTransaccion.empresa(),
          montoEscrito: aCentavos(estimacion.montoEscrito),
          ivaEstimado: deCentavosEnteros(estimacion.ivaEstimado),
        })),
      );
  }

  async sinPrecio(documentoId: string): Promise<RenglonSinPrecio[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(renglonesSinPrecio)
      .where(eq(renglonesSinPrecio.documentoId, documentoId))
      .orderBy(renglonesSinPrecio.orden);
    return filas.map((fila) => ({
      orden: fila.orden,
      articuloId: fila.articuloId,
      loteId: fila.loteId,
      cantidad: aDiezmilesimas(fila.cantidad),
      cantidadEscrita: aDiezmilesimas(fila.cantidadEscrita),
      unidadEscritaId: fila.unidadEscritaId,
      montoEscrito: fila.montoEscrito === null ? null : aCentavosEnteros(fila.montoEscrito),
      precioConIva: fila.precioConIva,
      combustibleId: fila.combustibleId,
      galones: fila.galones,
      exento: fila.exento,
      lineaDeOrigenId: fila.lineaDeOrigenId,
    }));
  }

  async agregarSinPrecio(documentoId: string, renglones: readonly RenglonSinPrecio[]): Promise<void> {
    await transaccionEnCurso()
      .insert(renglonesSinPrecio)
      .values(
        renglones.map((renglon) => ({
          ...renglon,
          documentoId,
          empresaId: deLaTransaccion.empresa(),
          cantidad: deDiezmilesimas(renglon.cantidad),
          cantidadEscrita: deDiezmilesimas(renglon.cantidadEscrita),
          montoEscrito: aCentavos(renglon.montoEscrito),
        })),
      );
  }
}
