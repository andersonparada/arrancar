import { and, eq, inArray, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ComputoDePrestacion,
  GocesRestados,
  PagoYaRestado,
  PrestacionesDeLaPlanilla,
} from '../../aplicacion/puertos/puertos-de-prestaciones-de-la-planilla.js';
import { inicioDelPeriodoDeLaPrestacion } from '../../dominio/calculo/finiquito/fechas.js';
import type { ReciboHistorico, TramoDeRelacion } from '../../dominio/calculo/finiquito/tipos.js';
import type { LineaDePrestacion } from '../../dominio/pagos-de-mas-de-prestacion.js';
import type { PrestacionAnual } from '../../dominio/periodo-de-prestacion.js';
import { computosDeFiniquito } from './computos-de-finiquito.tablas.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { novedades } from './novedades.tablas.js';
import { recibos } from './recibos.tablas.js';

const PRESTACIONES: PrestacionAnual[] = ['aguinaldo', 'bono_14'];

type FilaDeLinea = Pick<typeof lineasDeRecibo.$inferSelect, 'naturaleza' | 'monto' | 'origen'> & {
  trabajadorId: string;
  relacionId: string;
  hasta: string;
  periodo: string | null;
  /** El monto de la novedad de la que sale la línea. */
  novedad: string | null;
};

/** Una línea sin período (un concepto fijo antiguo) paga el que ya había empezado al terminar su recibo (§26.6). */
function lineaDe({ naturaleza, hasta, periodo, monto, origen, novedad, ...persona }: FilaDeLinea): LineaDePrestacion {
  const prestacion = naturaleza as PrestacionAnual;
  return {
    ...persona,
    prestacion,
    periodo: periodo ?? inicioDelPeriodoDeLaPrestacion(prestacion, hasta),
    monto: aCentavos(monto),
    aCuenta: aCentavos(novedad ?? '0'),
    porCondicion: origen === 'condicion',
  };
}

/** Un recibo de la propia planilla como lo trae el historial. */
const reciboPropio = (fila: {
  relacionId: string;
  tramosCubiertos: TramoDeRelacion[] | null;
  periodoDesde: string;
  periodoHasta: string;
  baseOrdinaria: string;
  baseVacaciones: string;
}): ReciboHistorico => ({
  relacionId: fila.relacionId,
  ...(fila.tramosCubiertos !== null && { tramosCubiertos: fila.tramosCubiertos }),
  desde: fila.periodoDesde,
  hasta: fila.periodoHasta,
  baseOrdinaria: aCentavos(fila.baseOrdinaria),
  baseVacaciones: aCentavos(fila.baseVacaciones),
});

/** Lo de aguinaldo y Bono 14 de una planilla: su candado, sus cómputos, sus líneas y quién ya restó sus pagos. */
export class PrestacionesDeLaPlanillaDrizzle implements PrestacionesDeLaPlanilla {
  async bloquearPersonas(planillaId: string): Promise<void> {
    await transaccionEnCurso().execute(sql`select planilla.bloquear_personas_de_la_planilla(${planillaId}::uuid)`);
  }

  async computos(planillaId: string): Promise<ComputoDePrestacion[]> {
    const filas = await transaccionEnCurso()
      .select({
        trabajadorId: recibos.trabajadorId,
        relacionId: recibos.relacionId,
        prestacion: computosDeFiniquito.prestacion,
        periodo: computosDeFiniquito.periodoDePrestacion,
        calculado: computosDeFiniquito.calculado,
        yaPagado: computosDeFiniquito.yaPagado,
      })
      .from(computosDeFiniquito)
      .innerJoin(recibos, eq(recibos.id, computosDeFiniquito.reciboId))
      .where(and(eq(recibos.planillaId, planillaId), inArray(computosDeFiniquito.prestacion, PRESTACIONES)));
    return filas.map((fila) => ({
      ...fila,
      prestacion: fila.prestacion as PrestacionAnual,
      periodo: fila.periodo ?? '',
      calculado: aCentavos(fila.calculado),
      yaPagado: aCentavos(fila.yaPagado),
    }));
  }

  async gocesRestados(planillaId: string): Promise<GocesRestados[]> {
    const filas = await transaccionEnCurso()
      .select({
        trabajadorId: recibos.trabajadorId,
        relacionId: recibos.relacionId,
        parametros: computosDeFiniquito.parametros,
      })
      .from(computosDeFiniquito)
      .innerJoin(recibos, eq(recibos.id, computosDeFiniquito.reciboId))
      .where(and(eq(recibos.planillaId, planillaId), eq(computosDeFiniquito.prestacion, 'vacaciones')));
    return filas.map(({ parametros, ...persona }) => ({ ...persona, huella: String(parametros['goces'] ?? '') }));
  }

  async novedadesTomadas(planillaId: string): Promise<Set<string>> {
    const filas = await transaccionEnCurso()
      .select({ id: novedades.id })
      .from(novedades)
      .where(eq(novedades.planillaId, planillaId));
    return new Set(filas.map(({ id }) => id));
  }

  async lineas(planillaId: string): Promise<LineaDePrestacion[]> {
    const filas = await transaccionEnCurso()
      .select({
        trabajadorId: recibos.trabajadorId,
        relacionId: recibos.relacionId,
        hasta: recibos.periodoHasta,
        naturaleza: lineasDeRecibo.naturaleza,
        periodo: lineasDeRecibo.periodoDePrestacion,
        monto: lineasDeRecibo.monto,
        origen: lineasDeRecibo.origen,
        novedad: novedades.monto,
      })
      .from(lineasDeRecibo)
      .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
      .leftJoin(novedades, eq(novedades.id, lineasDeRecibo.novedadId))
      .where(and(eq(recibos.planillaId, planillaId), inArray(lineasDeRecibo.naturaleza, PRESTACIONES)));
    return filas.map(lineaDe);
  }

  async recibosPropios(planillaId: string): Promise<Map<string, ReciboHistorico[]>> {
    const filas = await transaccionEnCurso()
      .select({
        trabajadorId: recibos.trabajadorId,
        relacionId: recibos.relacionId,
        tramosCubiertos: recibos.tramosCubiertos,
        periodoDesde: recibos.periodoDesde,
        periodoHasta: recibos.periodoHasta,
        baseOrdinaria: recibos.baseOrdinaria,
        baseVacaciones: recibos.baseVacaciones,
      })
      .from(recibos)
      .where(and(eq(recibos.planillaId, planillaId), inArray(recibos.tipoDePlanilla, ['ordinaria', 'complementaria'])));
    const resultado = new Map<string, ReciboHistorico[]>();
    for (const fila of filas) {
      resultado.set(fila.trabajadorId, [...(resultado.get(fila.trabajadorId) ?? []), reciboPropio(fila)]);
    }
    return resultado;
  }

  async septimoCambiado(planillaId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ cambio: boolean }>(
      sql`select planilla.septimo_cambiado_desde_el_calculo(${planillaId}::uuid) as cambio`,
    );
    return rows[0]?.cambio ?? false;
  }

  async planillaQueRestoElSeptimo(planillaId: string): Promise<number | null> {
    const { rows } = await transaccionEnCurso().execute<{ numero: number | null }>(
      sql`select planilla.planilla_que_resto_el_septimo(${planillaId}::uuid) as numero`,
    );
    return rows[0]?.numero ?? null;
  }

  async complementariaQueCompletoElSeptimo(planillaId: string): Promise<number | null> {
    const { rows } = await transaccionEnCurso().execute<{ numero: number | null }>(
      sql`select planilla.complementaria_que_completo_el_septimo(${planillaId}::uuid) as numero`,
    );
    return rows[0]?.numero ?? null;
  }

  async septimoCompletadoEnVacaciones(planillaId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ completado: boolean }>(
      sql`select planilla.septimo_completado_en_vacaciones(${planillaId}::uuid) as completado`,
    );
    return rows[0]?.completado ?? false;
  }

  async yaRestadosPorOtras(planillaId: string): Promise<PagoYaRestado[]> {
    const { rows } = await transaccionEnCurso().execute<{
      planilla_id: string;
      numero: number;
      tipo: string;
      trabajador_id: string;
      prestacion: PagoYaRestado['prestacion'];
    }>(sql`select * from planilla.pagos_ya_restados_por_otras(${planillaId}::uuid)`);
    return rows.map(({ planilla_id: planillaId, numero, tipo, trabajador_id: trabajadorId, prestacion }) => ({
      planillaId,
      numero,
      tipo,
      trabajadorId,
      prestacion,
    }));
  }
}
