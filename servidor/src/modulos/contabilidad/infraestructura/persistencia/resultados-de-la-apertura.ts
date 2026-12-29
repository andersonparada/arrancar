import { and, eq, ne, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ResultadosDeLaApertura } from '../../dominio/cierre/resultados-de-la-apertura.js';
import { cuentas } from './cuentas.tablas.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';

/** Lo que traen de resultados las partidas de apertura no anuladas, las del contador y las de los módulos. */
export async function resultadosDeLaApertura(): Promise<ResultadosDeLaApertura> {
  const [fila] = await transaccionEnCurso()
    .select({
      hayVentasOGastos: sql<boolean>`coalesce(bool_or(${cuentas.tipo} = 'resultados'), false)`,
      hayResultadoDelEjercicio: sql<boolean>`coalesce(bool_or(${cuentas.rubro} = 'resultado_del_ejercicio'), false)`,
    })
    .from(lineasDePartida)
    .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
    .innerJoin(cuentas, eq(cuentas.id, lineasDePartida.cuentaId))
    .where(and(eq(partidas.tipo, 'apertura'), ne(partidas.estado, 'anulada')));
  return fila!;
}
