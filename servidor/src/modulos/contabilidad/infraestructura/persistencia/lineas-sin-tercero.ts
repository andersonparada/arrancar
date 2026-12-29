import { and, asc, count, eq, notInArray, sql, sum } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LineasSinTerceroDeCuenta } from '../../aplicacion/puertos/puertos-de-cierre.js';
import type { ClaveDePeriodo } from '../../dominio/periodo.js';
import { TIPOS_DEL_CIERRE_ANUAL } from '../../dominio/tipos-de-partida.js';
import { cuentas } from './cuentas.tablas.js';
import { sinCompensarEnSuDocumento, sinParejaEnSuDocumento, type HastaElCorte } from './lineas-compensadas.js';
import { sinTerceroRegistrado } from './lectura-reservada.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';

const hastaElPeriodo =
  ({ ejercicio, mes }: ClaveDePeriodo): HastaElCorte =>
  (suPartida) =>
    sql`(${suPartida.ejercicio}, ${suPartida.mes}) <= (${ejercicio}, ${mes})`;

const sinTerceroDelPeriodo = ({ ejercicio, mes }: ClaveDePeriodo) =>
  and(
    eq(partidas.ejercicio, ejercicio),
    eq(partidas.mes, mes),
    eq(partidas.estado, 'contabilizada'),
    // El cierre y el traslado saldan las cuentas sin tercero a propósito.
    notInArray(partidas.tipo, [...TIPOS_DEL_CIERRE_ANUAL]),
    eq(cuentas.pideTercero, true),
    sinTerceroRegistrado,
    sinCompensarEnSuDocumento(hastaElPeriodo({ ejercicio, mes })),
    sinParejaEnSuDocumento(hastaElPeriodo({ ejercicio, mes })),
  );

/**
 * Las líneas contabilizadas del período sin tercero en una cuenta que lo pide, sumadas por cuenta y en su orden; sin las
 * que ya quedaron saldadas dentro de su documento hasta ese período
 * (ni las parejas opuestas que deja asignar y quitar un tercero).
 */
export async function lineasSinTerceroDelMes(clave: ClaveDePeriodo): Promise<LineasSinTerceroDeCuenta[]> {
  const filas = await transaccionEnCurso()
    .select({
      codigo: cuentas.codigo,
      nombre: cuentas.nombre,
      lineas: count(),
      debe: sum(lineasDePartida.debe),
      haber: sum(lineasDePartida.haber),
    })
    .from(lineasDePartida)
    .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
    .innerJoin(cuentas, eq(cuentas.id, lineasDePartida.cuentaId))
    .where(sinTerceroDelPeriodo(clave))
    .groupBy(cuentas.codigo, cuentas.nombre)
    .orderBy(asc(cuentas.codigo));
  return filas.map(({ codigo, nombre, lineas, debe, haber }) => ({
    codigo,
    nombre,
    lineas,
    debeCentavos: aCentavos(debe ?? '0'),
    haberCentavos: aCentavos(haber ?? '0'),
  }));
}
