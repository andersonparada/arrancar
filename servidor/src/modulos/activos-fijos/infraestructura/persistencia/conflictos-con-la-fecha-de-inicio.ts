import { and, eq, gte, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConflictosConLaFechaDeInicio } from '../../aplicacion/puertos/consultas-saldos-iniciales.js';
import { activos } from './activos.tablas.js';
import { cierres } from './cierres.tablas.js';
import { costos } from './costos.tablas.js';
import { divisiones } from './divisiones.tablas.js';
import { mejoras } from './mejoras.tablas.js';
import { notasSinMarcaAplicadasAntesDe } from './notas-sin-marca-aplicadas.drizzle.js';

const cuenta = async (donde: SQL | undefined): Promise<number> => {
  const [fila] = await transaccionEnCurso()
    .select({ cantidad: sql<number>`count(*)::int` })
    .from(activos)
    .where(donde);
  return fila?.cantidad ?? 0;
};

async function hayCierres(): Promise<boolean> {
  const [cierre] = await transaccionEnCurso()
    .select({ periodo: cierres.periodo })
    .from(cierres)
    .where(eq(cierres.estado, 'cerrado'))
    .limit(1);
  return cierre !== undefined;
}

const esSaldoInicial = eq(activos.origen, 'saldo_inicial');
const deOtroOrigen = sql`${activos.origen} is distinct from 'saldo_inicial'`;

/** Alguna línea del libro puso costo vigente en el activo: esa compra lo respalda aunque sea anterior al inicio. */
const conCompra = sql`exists (select 1 from ${costos} where ${costos.activoId} = ${activos.id}
  and ${costos.estado} = 'vigente' and ${costos.lineaDeDocumentoId} is not null)`;

/** Los activos (y saldos iniciales) que la fecha nueva dejaría fuera de lugar. */
async function activosFueraDeLugar(fecha: string) {
  return {
    saldosConFechaPosterior: await cuenta(
      and(esSaldoInicial, or(gte(activos.fechaDeAdquisicion, fecha), gte(activos.fechaDeInicioDeUso, fecha))),
    ),
    saldosConDivisiones: await cuenta(
      and(
        esSaldoInicial,
        sql`exists (select 1 from ${divisiones} d where d.estado = 'vigente' and d.activo_origen_id = ${activos.id})`,
      ),
    ),
    otrosConUsoAnterior: await cuenta(and(deOtroOrigen, lt(activos.fechaDeInicioDeUso, fecha))),
    otrosConAdquisicionAnterior: await cuenta(
      and(
        deOtroOrigen,
        lt(activos.fechaDeAdquisicion, fecha),
        or(isNull(activos.fechaDeInicioDeUso), gte(activos.fechaDeInicioDeUso, fecha)),
        sql`not ${conCompra}`,
      ),
    ),
  };
}

async function mejorasAnterioresA(fecha: string): Promise<number> {
  const [fila] = await transaccionEnCurso()
    .select({ cantidad: sql<number>`count(*)::int` })
    .from(mejoras)
    .where(and(eq(mejoras.estado, 'vigente'), lt(mejoras.fecha, fecha)));
  return fila?.cantidad ?? 0;
}

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export async function conflictosConLaFechaDeInicio(fecha: string): Promise<ConflictosConLaFechaDeInicio> {
  return {
    ...(await activosFueraDeLugar(fecha)),
    mejorasAnteriores: await mejorasAnterioresA(fecha),
    notasSinMarcaAnteriores: await notasSinMarcaAplicadasAntesDe(fecha),
    hayCierres: await hayCierres(),
  };
}
