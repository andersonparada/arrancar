import { and, asc, count, eq, sql, sum } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LineasSinTerceroDeCuenta } from '../../aplicacion/puertos/puertos-de-cierre.js';
import type { ClaveDePeriodo } from '../../dominio/periodo.js';
import { cuentas } from './cuentas.tablas.js';
import { sinCompensarEnSuDocumento } from './lineas-compensadas.js';
import { sinTerceroRegistrado } from './lectura-reservada.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';

const sinTerceroDelPeriodo = ({ ejercicio, mes }: ClaveDePeriodo) =>
  and(
    eq(partidas.ejercicio, ejercicio),
    eq(partidas.mes, mes),
    eq(partidas.estado, 'contabilizada'),
    eq(cuentas.pideTercero, true),
    sinTerceroRegistrado,
    sinCompensarEnSuDocumento((suPartida) => sql`(${suPartida.ejercicio}, ${suPartida.mes}) <= (${ejercicio}, ${mes})`),
  );

/**
 * Las líneas contabilizadas del período sin tercero en una cuenta que lo pide, sumadas por cuenta y en su orden; sin las
 * que ya quedaron saldadas dentro de su documento hasta ese período.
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
