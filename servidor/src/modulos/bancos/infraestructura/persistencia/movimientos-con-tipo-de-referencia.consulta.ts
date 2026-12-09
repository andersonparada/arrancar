import { and, asc, eq, gte, isNotNull, isNull, lte, ne, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  MovimientoConTipoDeReferencia,
  RangoDeLaPregunta,
} from '../../aplicacion/puertos/consultas-de-moneda-extranjera.js';
import { movimientos } from './movimientos.tablas.js';

const COLUMNAS = {
  movimientoId: movimientos.id,
  cuentaBancariaId: movimientos.cuentaBancariaId,
  tipo: movimientos.tipo,
  fecha: movimientos.fecha,
  moneda: movimientos.moneda,
  fechaDelTipoDeCambio: sql<string>`${movimientos.fechaDelTipoDeCambio}::text`,
  tipoDeCambio: sql<string>`${movimientos.tipoDeCambio}::text`,
  monto: movimientos.monto,
  montoEnQuetzales: movimientos.montoEnQuetzales,
  referencia: movimientos.referencia,
};

/** Vigente (ni anulado ni revertido ni inverso ni de apertura: usa el tipo del corte a propósito, V-7), en moneda extranjera, con tipo de referencia y dentro del rango. */
const delRangoConTipoDeReferencia = ({ desde, hasta }: RangoDeLaPregunta) =>
  and(
    ne(movimientos.moneda, 'GTQ'),
    isNotNull(movimientos.fechaDelTipoDeCambio),
    isNull(movimientos.anuladoEn),
    isNull(movimientos.revertidoEn),
    isNull(movimientos.revierteAId),
    eq(movimientos.saldoInicial, false),
    gte(movimientos.fecha, desde),
    lte(movimientos.fecha, hasta),
  );

/**
 * Los movimientos vigentes del rango en moneda extranjera que usaron un tipo de referencia. Un movimiento revertido y
 * su inverso se omiten: ya no cuentan en el saldo.
 */
export async function movimientosConTipoDeReferencia(
  rango: RangoDeLaPregunta,
): Promise<MovimientoConTipoDeReferencia[]> {
  const filas = await transaccionEnCurso()
    .select(COLUMNAS)
    .from(movimientos)
    .where(delRangoConTipoDeReferencia(rango))
    .orderBy(asc(movimientos.fecha), asc(movimientos.id));
  return filas.map(({ monto, montoEnQuetzales, ...resto }) => ({
    ...resto,
    montoCentavos: aCentavos(monto),
    montoEnQuetzalesCentavos: aCentavos(montoEnQuetzales),
  }));
}
