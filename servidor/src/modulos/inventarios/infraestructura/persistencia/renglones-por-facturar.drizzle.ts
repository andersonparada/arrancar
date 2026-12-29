import { and, eq, inArray, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { EstimacionGuardada, RenglonSinPrecio } from '../../aplicacion/puertos/entradas-por-facturar.js';
import type { SaldoDeEntrada } from '../../dominio/devolucion-por-facturar.js';
import { aCentavosEnteros, aDiezmilesimas, deCentavosEnteros, deDiezmilesimas } from '../../dominio/decimales.js';
import { documentos } from './documentos.tablas.js';
import { movimientos } from './movimientos.tablas.js';
import { entradasPorFacturar, renglonesSinPrecio } from './por-facturar.tablas.js';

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
    const entradas = await transaccionEnCurso()
      .select({ movimiento: movimientos })
      .from(movimientos)
      .innerJoin(documentos, eq(documentos.id, movimientos.documentoId))
      .where(and(eq(documentos.id, documentoId), eq(movimientos.vigente, true), eq(movimientos.tipo, 'entrada')))
      .orderBy(movimientos.secuencia);
    if (entradas.length === 0) return [];
    const devueltas = await devoluciones(entradas.map((e) => e.movimiento.id));
    return entradas.map(({ movimiento }) => {
      const devuelta = devueltas.find((d) => d.origen === movimiento.id);
      return {
        movimientoId: movimiento.id,
        articuloId: movimiento.articuloId,
        loteId: movimiento.loteId,
        cantidad: aDiezmilesimas(movimiento.cantidad),
        devuelta: aDiezmilesimas(devuelta?.cantidad ?? '0'),
        costoCentavos: aCentavosEnteros(movimiento.costoTotal),
        costoDevuelto: aCentavosEnteros(devuelta?.costo ?? '0'),
      };
    });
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
