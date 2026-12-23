import { and, eq, lt, lte, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CorteDeReporte } from '../../aplicacion/puertos/consultas-de-reportes.js';
import { sumarMeses } from '../../dominio/depreciacion/meses.js';
import type { LibroDeDepreciacion } from '../../dominio/depreciacion/tramo.js';
import { cuotas } from './cuotas.tablas.js';
import { divisiones } from './divisiones.tablas.js';
import { saldosIniciales } from './saldos-iniciales.tablas.js';

export type AcumuladaPorLibro = Record<LibroDeDepreciacion, number>;

type PorActivo = Map<string, AcumuladaPorLibro>;

function sumar(porActivo: PorActivo, donde: { activoId: string; libro: LibroDeDepreciacion }, monto: number) {
  const acumulada = porActivo.get(donde.activoId) ?? { contable: 0, fiscal: 0 };
  acumulada[donde.libro] += monto;
  porActivo.set(donde.activoId, acumulada);
}

/** Lo que cada activo traía depreciado en sus dos libros al día de corte (saldos iniciales). */
async function sumarSaldosIniciales(porActivo: PorActivo, hasta?: string): Promise<void> {
  const filas = await transaccionEnCurso()
    .select({
      activoId: saldosIniciales.activoId,
      contable: saldosIniciales.depreciacionAcumuladaContable,
      fiscal: saldosIniciales.depreciacionAcumuladaFiscal,
    })
    .from(saldosIniciales)
    .where(hasta ? lte(saldosIniciales.fechaDeCorte, hasta) : undefined);
  for (const { activoId, contable, fiscal } of filas) {
    sumar(porActivo, { activoId, libro: 'contable' }, aCentavos(contable));
    sumar(porActivo, { activoId, libro: 'fiscal' }, aCentavos(fiscal));
  }
}

/** Lo que las cuotas vigentes anteriores al período depreciaron de cada activo y libro. */
async function sumarCuotas(porActivo: PorActivo, periodo: string): Promise<void> {
  const filas = await transaccionEnCurso()
    .select({ activoId: cuotas.activoId, libro: cuotas.libro, suma: sql<string>`sum(${cuotas.monto})` })
    .from(cuotas)
    .where(and(eq(cuotas.vigente, true), lt(cuotas.periodo, periodo)))
    .groupBy(cuotas.activoId, cuotas.libro);
  for (const { activoId, libro, suma } of filas) sumar(porActivo, { activoId, libro }, aCentavos(suma));
}

/**
 * Lo que las divisiones vigentes que cumplen `cuentan` pasaron de depreciación acumulada: el activo nuevo la recibe y el
 * origen la cede. Las cuotas de los meses anteriores se quedan en el origen (§7.6). El cierre cuenta las divisiones por su
 * `periodo`; un corte, por su `fecha`, igual que su costo y la existencia del activo nuevo.
 */
async function sumarDivisiones(porActivo: PorActivo, cuentan: SQL): Promise<void> {
  const filas = await transaccionEnCurso()
    .select({
      origenId: divisiones.activoOrigenId,
      nuevoId: divisiones.activoNuevoId,
      contable: divisiones.acumuladaContableSeparada,
      fiscal: divisiones.acumuladaFiscalSeparada,
    })
    .from(divisiones)
    .where(and(eq(divisiones.estado, 'vigente'), cuentan));
  for (const { origenId, nuevoId, contable, fiscal } of filas) {
    if (!nuevoId) continue;
    sumar(porActivo, { activoId: nuevoId, libro: 'contable' }, aCentavos(contable));
    sumar(porActivo, { activoId: nuevoId, libro: 'fiscal' }, aCentavos(fiscal));
    sumar(porActivo, { activoId: origenId, libro: 'contable' }, -aCentavos(contable));
    sumar(porActivo, { activoId: origenId, libro: 'fiscal' }, -aCentavos(fiscal));
  }
}

/**
 * `acumuladaAl` (§7.6) de todos los activos al cierre del mes anterior al período: la depreciación acumulada de su saldo
 * inicial (AF-6) más la suma de sus cuotas vigentes anteriores, más las acumuladas que recibió en divisiones y menos las
 * que cedió (las divisiones con `periodo` hasta ese mes; con `divisionesAl`, las de `fecha` hasta ese día, como piden los
 * cortes; con
 * `saldosHasta`, solo los saldos iniciales cuyo corte no es posterior a esa fecha). El cierre lee de aquí; las bajas y la ficha, de `HistorialDeDepreciacionDrizzle`, con la misma regla.
 */
export async function acumuladasAntesDe(
  periodo: string,
  { divisionesAl, saldosHasta }: { divisionesAl?: string; saldosHasta?: string } = {},
): Promise<Map<string, AcumuladaPorLibro>> {
  const porActivo: PorActivo = new Map();
  await sumarSaldosIniciales(porActivo, saldosHasta);
  await sumarCuotas(porActivo, periodo);
  await sumarDivisiones(
    porActivo,
    divisionesAl ? lte(divisiones.fecha, divisionesAl) : lte(divisiones.periodo, periodo),
  );
  return porActivo;
}

/**
 * Las cuotas hasta el mes del corte y las divisiones con fecha hasta su último día; sin corte, todo. El corte contable (con
 * `cuotasHasta`) además no cuenta lo depreciado de una carga inicial posterior a su fecha: el mayor no la tiene.
 */
export function acumuladasAlCorte(corte: CorteDeReporte | null): Promise<Map<string, AcumuladaPorLibro>> {
  if (!corte) return acumuladasAntesDe('9999-12-01');
  const { periodo, cuotasHasta, ultimoDia } = corte;
  return acumuladasAntesDe(sumarMeses(cuotasHasta ?? periodo, 1), {
    divisionesAl: ultimoDia,
    saldosHasta: cuotasHasta && ultimoDia,
  });
}
