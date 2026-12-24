import { and, eq, getTableColumns, gt, isNull, lte, ne, or, sql, type AnyColumn } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { MovimientoParaConciliar } from '../../aplicacion/calculo-de-conciliacion.js';
import type { MovimientoConMarcaDto } from '../../aplicacion/dto/conciliacion.dto.js';
import type { Periodo } from '../../dominio/conciliacion.js';
import { cheques } from './cheques.tablas.js';
import { conciliaciones } from './conciliaciones.tablas.js';
import { cuotasDeTarjeta } from './cuotas-de-tarjeta.tablas.js';
import { movimientos } from './movimientos.tablas.js';

const chequeDelMovimiento = alias(cheques, 'cheque_de_conciliacion');

const columnasDeMovimiento = {
  ...getTableColumns(movimientos),
  chequeId: chequeDelMovimiento.id,
  numeroDeCheque: chequeDelMovimiento.numero,
};

type FilaDeMovimiento = typeof movimientos.$inferSelect & { chequeId: string | null; numeroDeCheque: number | null };

/**
 * Marcado en una conciliación de un mes posterior: para este mes seguía pendiente.
 * Así el documento de un mes ya autorizado no cambia cuando después se cobra un
 * cheque que estaba en circulación.
 */
const marcadoDespuesDe = (finDelMes: string) =>
  sql`exists (
    select 1 from ${conciliaciones}
    where ${conciliaciones.id} = ${movimientos.conciliacionId}
      and ${conciliaciones.hasta} > ${finDelMes}::date
  )`;

/** Marcado en una conciliación de un período que terminó antes de `finDelMes`. */
const marcadoAntesDe = (finDelMes: string) =>
  sql`exists (
    select 1 from ${conciliaciones}
    where ${conciliaciones.id} = ${movimientos.conciliacionId}
      and ${conciliaciones.hasta} < ${finDelMes}::date
  )`;

/** El saldo del estado de cuenta de la carga inicial no se marca: es lo que el banco ya había visto al corte. */
const noEsElSaldoDelBanco = (columna: AnyColumn) => or(isNull(columna), ne(columna, 'saldo_del_banco'));

/** Un cargo en cuotas no se marca: lo son sus cuotas (ver `conciliacion-cuotas.drizzle.ts`). */
const tieneCuotas = sql`exists (select 1 from ${cuotasDeTarjeta} where ${cuotasDeTarjeta.movimientoId} = ${movimientos.id})`;

/**
 * Vigentes, de la cuenta, con fecha hasta el fin de mes, que no se marcaron en
 * una conciliación anterior: los marcados en esta, los pendientes y los que se
 * marcaron en un mes posterior. Se suman los cheques de fecha posterior, que el banco puede pagar
 * antes (C. Com. art. 501); el saldo del banco de la carga inicial nunca es candidato.
 */
const candidatosDe = (cuentaBancariaId: string, finDelMes: string, conciliacionId: string) =>
  and(
    eq(movimientos.cuentaBancariaId, cuentaBancariaId),
    isNull(movimientos.anuladoEn),
    noEsElSaldoDelBanco(movimientos.parteDeApertura),
    sql`not ${tieneCuotas}`,
    or(lte(movimientos.fecha, finDelMes), and(eq(movimientos.tipo, 'cheque'), gt(movimientos.fecha, finDelMes))),
    or(isNull(movimientos.conciliacionId), eq(movimientos.conciliacionId, conciliacionId), marcadoDespuesDe(finDelMes)),
  );

function aMovimientoConMarca(fila: FilaDeMovimiento, conciliacionId: string): MovimientoConMarcaDto {
  const {
    empresaId: _empresaId,
    creadoEn: _creadoEn,
    actualizadoEn: _actualizadoEn,
    creadoPor: _creadoPor,
    actualizadoPor: _actualizadoPor,
    anuladoEn,
    revertidoEn,
    conciliacionId: marcadaEn,
    ...dto
  } = fila;
  return {
    ...dto,
    anuladoEn: anuladoEn ? anuladoEn.toISOString() : null,
    revertidoEn: revertidoEn ? revertidoEn.toISOString() : null,
    conciliacionId: marcadaEn,
    cuentaBancariaNombre: null,
    // Conciliar no usa de quién es el movimiento.
    terceroNombre: null,
    puedeAsignarTercero: false,
    marcado: marcadaEn === conciliacionId,
  };
}

/** Igual que `aMovimientoConMarca`, pero solo lo que necesita el cálculo puro. */
export function aMovimientoParaConciliar(m: MovimientoConMarcaDto): MovimientoParaConciliar {
  const { id, tipo, fecha, monto, numeroDeCheque, beneficiario, referencia, marcado } = m;
  const { saldoInicial: deApertura, parteDeApertura } = m;
  return { id, tipo, fecha, monto, numeroDeCheque, beneficiario, referencia, marcado, deApertura, parteDeApertura };
}

/**
 * Los cheques de fecha posterior al fin de mes que el banco ya pagó en una conciliación de un mes anterior: no son
 * candidatos (ya no se marcan), pero siguen restando del saldo del estado de cuenta hasta que llegue su fecha.
 */
export async function cobradosEnMesesAnterioresDe(
  cuentaBancariaId: string,
  finDelMes: string,
): Promise<MovimientoParaConciliar[]> {
  const filas = await transaccionEnCurso()
    .select(columnasDeMovimiento)
    .from(movimientos)
    .leftJoin(chequeDelMovimiento, eq(chequeDelMovimiento.movimientoId, movimientos.id))
    .where(
      and(
        eq(movimientos.cuentaBancariaId, cuentaBancariaId),
        isNull(movimientos.anuladoEn),
        eq(movimientos.tipo, 'cheque'),
        gt(movimientos.fecha, finDelMes),
        marcadoAntesDe(finDelMes),
      ),
    );
  return filas.map((fila) => ({
    ...aMovimientoParaConciliar(aMovimientoConMarca(fila, '')),
    cobradoEnMesAnterior: true,
  }));
}

export async function idsDeCandidatosDe(
  cuentaBancariaId: string,
  finDelMes: string,
  conciliacionId: string,
): Promise<string[]> {
  const filas = await transaccionEnCurso()
    .select({ id: movimientos.id })
    .from(movimientos)
    .where(candidatosDe(cuentaBancariaId, finDelMes, conciliacionId));
  return filas.map((fila) => fila.id);
}

export async function candidatosConMarcaDe(
  cuentaBancariaId: string,
  finDelMes: string,
  conciliacionId: string,
): Promise<MovimientoConMarcaDto[]> {
  const filas = await transaccionEnCurso()
    .select(columnasDeMovimiento)
    .from(movimientos)
    .leftJoin(chequeDelMovimiento, eq(chequeDelMovimiento.movimientoId, movimientos.id))
    .where(candidatosDe(cuentaBancariaId, finDelMes, conciliacionId))
    .orderBy(movimientos.fecha);
  return filas.map((fila) => aMovimientoConMarca(fila, conciliacionId));
}

/**
 * Los vigentes con fecha posterior a `despuesDe` (el corte de la carga o el fin del período anterior) y hasta el fin
 * del período, para el lado de libros; `marcado` no aplica y va en `false`.
 */
export async function movimientosDelMesDe(
  cuentaBancariaId: string,
  periodo: { despuesDe: string; hasta: string },
): Promise<MovimientoParaConciliar[]> {
  const filas = await transaccionEnCurso()
    .select(columnasDeMovimiento)
    .from(movimientos)
    .leftJoin(chequeDelMovimiento, eq(chequeDelMovimiento.movimientoId, movimientos.id))
    .where(
      and(
        eq(movimientos.cuentaBancariaId, cuentaBancariaId),
        isNull(movimientos.anuladoEn),
        gt(movimientos.fecha, periodo.despuesDe),
        lte(movimientos.fecha, periodo.hasta),
      ),
    );
  return filas.map((fila) => aMovimientoParaConciliar(aMovimientoConMarca(fila, '')));
}

/** Si la cuenta ya tiene alguna conciliación, de cualquier estado. */
export async function tieneAlgunaConciliacionDe(cuentaBancariaId: string): Promise<boolean> {
  const [fila] = await transaccionEnCurso()
    .select({ id: conciliaciones.id })
    .from(conciliaciones)
    .where(eq(conciliaciones.cuentaBancariaId, cuentaBancariaId))
    .limit(1);
  return fila !== undefined;
}

/** Si la cuenta tiene una conciliación de un mes anterior a `periodo`. */
export async function hayConciliacionAnteriorA(cuentaBancariaId: string, { anio, mes }: Periodo): Promise<boolean> {
  const [fila] = await transaccionEnCurso()
    .select({ id: conciliaciones.id })
    .from(conciliaciones)
    .where(
      and(
        eq(conciliaciones.cuentaBancariaId, cuentaBancariaId),
        sql`make_date(${conciliaciones.anio}, ${conciliaciones.mes}, 1) < make_date(${anio}, ${mes}, 1)`,
      ),
    )
    .limit(1);
  return fila !== undefined;
}

/** Que no haya pasado por el banco: sin marca, o marcado en la conciliación que se está haciendo. */
const sinPasarPorElBanco = (marca: AnyColumn, conciliacionId: string) => or(isNull(marca), eq(marca, conciliacionId));

/**
 * Ids de los pares original + inverso que nunca pasaron por el banco (ninguno de los dos marcado en
 * otra conciliación) y tienen fecha hasta `finDelMes`: se marcan juntos, compensados, y así no
 * aparecen como partidas en tránsito.
 */
export async function paresCompensadosPendientesDe(
  cuentaBancariaId: string,
  finDelMes: string,
  conciliacionId: string,
): Promise<string[]> {
  const original = alias(movimientos, 'original_compensado');
  const inverso = alias(movimientos, 'inverso_compensado');
  const filas = await transaccionEnCurso()
    .select({ idOriginal: original.id, idInverso: inverso.id })
    .from(inverso)
    .innerJoin(original, eq(inverso.revierteAId, original.id))
    .where(
      and(
        eq(inverso.cuentaBancariaId, cuentaBancariaId),
        sinPasarPorElBanco(inverso.conciliacionId, conciliacionId),
        sinPasarPorElBanco(original.conciliacionId, conciliacionId),
        noEsElSaldoDelBanco(original.parteDeApertura),
        lte(inverso.fecha, finDelMes),
        lte(original.fecha, finDelMes),
      ),
    );
  return filas.flatMap((fila) => [fila.idOriginal, fila.idInverso]);
}
