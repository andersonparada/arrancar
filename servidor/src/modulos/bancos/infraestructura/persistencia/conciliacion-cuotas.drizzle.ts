import { and, asc, eq, isNull, lte, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { MovimientoParaConciliar } from '../../aplicacion/calculo-de-conciliacion.js';
import type { CuotaConMarcaDto } from '../../aplicacion/dto/conciliacion.dto.js';
import { conciliaciones } from './conciliaciones.tablas.js';
import { cuotasDeTarjeta } from './cuotas-de-tarjeta.tablas.js';
import { movimientos } from './movimientos.tablas.js';

/** Marcada en una conciliación cuyo período terminó después de `hasta`: para este corte seguía por facturar. */
const marcadaDespuesDe = (hasta: string) =>
  sql`exists (
    select 1 from ${conciliaciones}
    where ${conciliaciones.id} = ${cuotasDeTarjeta.conciliacionId} and ${conciliaciones.hasta} > ${hasta}::date
  )`;

/**
 * Las cuotas de cargos vigentes de la tarjeta con fecha hasta el corte que se pueden marcar en esta conciliación: las
 * pendientes, las marcadas en esta y las que se marcaron en un corte posterior (para este seguían por facturar).
 */
const candidatasDe = (cuentaBancariaId: string, hasta: string, conciliacionId: string) =>
  and(
    eq(movimientos.cuentaBancariaId, cuentaBancariaId),
    isNull(movimientos.anuladoEn),
    lte(movimientos.fecha, hasta),
    or(
      isNull(cuotasDeTarjeta.conciliacionId),
      eq(cuotasDeTarjeta.conciliacionId, conciliacionId),
      marcadaDespuesDe(hasta),
    ),
  );

const totalDeCuotas = sql<number>`(select count(*)::int from ${cuotasDeTarjeta} as todas
  where todas.movimiento_id = ${cuotasDeTarjeta.movimientoId})`;

/** Las cuotas candidatas de la conciliación, con si están marcadas en ella. */
export async function cuotasCandidatasDe(
  cuentaBancariaId: string,
  hasta: string,
  conciliacionId: string,
): Promise<CuotaConMarcaDto[]> {
  const filas = await transaccionEnCurso()
    .select({
      id: cuotasDeTarjeta.id,
      movimientoId: cuotasDeTarjeta.movimientoId,
      numero: cuotasDeTarjeta.numero,
      totalDeCuotas,
      fecha: movimientos.fecha,
      monto: cuotasDeTarjeta.monto,
      beneficiario: movimientos.beneficiario,
      referencia: movimientos.referencia,
      conciliacionId: cuotasDeTarjeta.conciliacionId,
    })
    .from(cuotasDeTarjeta)
    .innerJoin(movimientos, eq(movimientos.id, cuotasDeTarjeta.movimientoId))
    .where(candidatasDe(cuentaBancariaId, hasta, conciliacionId))
    .orderBy(asc(movimientos.fecha), asc(cuotasDeTarjeta.numero));
  return filas.map(({ conciliacionId: marcadaEn, ...cuota }) => ({ ...cuota, marcada: marcadaEn === conciliacionId }));
}

/** Los ids de las cuotas que se pueden marcar en esta conciliación. */
export async function idsDeCuotasCandidatasDe(
  cuentaBancariaId: string,
  hasta: string,
  conciliacionId: string,
): Promise<string[]> {
  const filas = await transaccionEnCurso()
    .select({ id: cuotasDeTarjeta.id })
    .from(cuotasDeTarjeta)
    .innerJoin(movimientos, eq(movimientos.id, cuotasDeTarjeta.movimientoId))
    .where(candidatasDe(cuentaBancariaId, hasta, conciliacionId));
  return filas.map((fila) => fila.id);
}

/** Una cuota como candidato del cálculo: un débito de la fecha del cargo; las pendientes salen aparte, como «cuotas por facturar». */
export function cuotaParaConciliar(cuota: CuotaConMarcaDto): MovimientoParaConciliar {
  const { id, movimientoId, numero, totalDeCuotas: total, fecha, monto, beneficiario, referencia, marcada } = cuota;
  return {
    id,
    tipo: 'debito',
    fecha,
    monto,
    numeroDeCheque: null,
    beneficiario,
    referencia,
    marcado: marcada,
    deApertura: false,
    parteDeApertura: null,
    cuota: { cargoId: movimientoId, numero, total },
  };
}
