import { getTableColumns, sql } from 'drizzle-orm';
import type { MovimientoDelKardex } from '../../dominio/costeo/movimientos-del-kardex.js';
import { aCentavosEnteros, aDiezmilesimas, aMillonesimas } from '../../dominio/decimales.js';
import { movimientos } from './movimientos.tablas.js';
import { ORDEN_DEL_DIA } from '../../dominio/movimiento.js';
import { BASE_DE_CORRECCION } from '../../dominio/rebaja.js';

type FilaDeMovimiento = typeof movimientos.$inferSelect & {
  parteDeReparto?: string | null;
  aCostoDeLaNota?: boolean;
  baseDelReparto?: string | null;
};

/**
 * Las columnas del movimiento más lo que le toca de un reparto (nulo si no es de una rebaja o un costo adicional): el
 * monto fijo que el recálculo reparte entre absorbido y resultados. Los nombres van completos: en una consulta de una
 * sola tabla, Drizzle quita el prefijo y la subconsulta compararía la columna con ella misma (con dos repartos de la
 * misma entrada devolvería dos filas).
 */
export const columnasConReparto = () => ({
  ...getTableColumns(movimientos),
  parteDeReparto: sql<string | null>`(select r.monto from inventarios.repartos_de_costo as r
    where r.documento_id = inventarios.movimientos.documento_id
      and r.movimiento_de_entrada_id = inventarios.movimientos.movimiento_de_origen_id)`,
  /** Si es la devolución con nota de algo que se ligó a una factura: sale a lo que ella cobró. */
  aCostoDeLaNota: sql<boolean>`(inventarios.movimientos.monto_de_nota is not null
    and inventarios.movimientos.linea_de_documento_de_compra_id is not null
    and exists (select 1 from inventarios.renglones_de_facturas_de_entradas as l
      where l.movimiento_id = inventarios.movimientos.movimiento_de_origen_id))`,
  /** El renglón de valor de una corrección de peso: su reparto lleva esa base (no depende del alcance de bodegas). */
  baseDelReparto: sql<string | null>`(select r.base_del_reparto from inventarios.repartos_de_costo as r
    where r.documento_id = inventarios.movimientos.documento_id
      and r.movimiento_de_entrada_id = inventarios.movimientos.movimiento_de_origen_id)`,
});

/** Las corrientes entran (0) o salen (2); solo la corrección de peso mueve cantidad entre las dos (1). */
const esDeCorreccion = (fila: FilaDeMovimiento): boolean =>
  fila.tipo === 'valor'
    ? fila.baseDelReparto === BASE_DE_CORRECCION
    : fila.tipo !== 'traslado' && fila.ordenDelDia === ORDEN_DEL_DIA.valor;

/** Lo que pasa de la fila al movimiento sin conversión. */
function columnasTalCual(fila: FilaDeMovimiento) {
  const { id, documentoId, articuloId, bodegaId, loteId, fecha, secuencia, tipo, tipoDeInventario } = fila;
  return { id, documentoId, articuloId, bodegaId, loteId, fecha, secuencia, tipo, tipoDeInventario };
}

/** Pasa una fila de `inventarios.movimientos` (numeric como texto) a enteros, sin coma flotante. */
export function aMovimientoDelKardex(fila: FilaDeMovimiento): MovimientoDelKardex {
  return {
    ...columnasTalCual(fila),
    cantidad: aDiezmilesimas(fila.cantidad),
    costoTotal: aCentavosEnteros(fila.costoTotal),
    costoUnitario: aMillonesimas(fila.costoUnitario),
    costoDelMetodo: fila.costoDelMetodo,
    saldoCantidad: aDiezmilesimas(fila.saldoCantidad),
    saldoValor: aCentavosEnteros(fila.saldoValor),
    montoAResultados: aCentavosEnteros(fila.montoAResultados),
    movimientoDeOrigenId: fila.movimientoDeOrigenId,
    lineaDeCompraId: fila.lineaDeDocumentoDeCompraId,
    documentoDeCompraId: fila.documentoDeCompraId,
    parteDeReparto: fila.parteDeReparto ? aCentavosEnteros(fila.parteDeReparto) : null,
    fechaDeCapa: fila.fechaDeCapa,
    montoDeNota: fila.montoDeNota === null ? null : aCentavosEnteros(fila.montoDeNota),
    aCostoDeLaNota: fila.aCostoDeLaNota ?? false,
    vigente: fila.vigente,
    ...(esDeCorreccion(fila) ? { deCorreccion: true } : {}),
  };
}
