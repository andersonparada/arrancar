import { and, between, desc, eq, inArray, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { esPosibleContratoIndefinido } from '../../dominio/avisos-de-contrato.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type {
  LectorDeRelacionesPorLiquidar,
  NovedadDeFiniquito,
  RelacionPorLiquidar,
} from '../../aplicacion/puertos/puertos-de-finiquito.js';
import { condiciones } from './condiciones.tablas.js';
import { derivadosDeRelaciones, type DerivadosDeRelacion } from './derivados-de-relaciones.drizzle.js';
import { relacionesAnterioresSinFiniquito } from './relaciones-anteriores-sin-finiquito.drizzle.js';
import { novedades } from './novedades.tablas.js';
import { recibos } from './recibos.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

type FilaDeRelacion = typeof relacionesLaborales.$inferSelect;

/** Lo que de la relación sale de otras tablas o de otras relaciones de la persona. */
interface DerivadosDeLaLiquidacion {
  posibleContratoIndefinido: boolean;
  relacionAnteriorSinFiniquito: boolean;
}
type FilaDeCondicion = typeof condiciones.$inferSelect;

/** Lo que de la condición vigente al terminar decide cómo se liquida. */
const datosDeLaCondicion = (condicion: FilaDeCondicion) => ({
  condicionId: condicion.id,
  grupoDePagoId: condicion.grupoDePagoId,
  localidadId: condicion.localidadId,
  departamentoId: condicion.departamentoId,
  claseDeTrabajo: condicion.claseDeTrabajo,
  destinoDelCosto: condicion.destinoDelCosto,
  tipoDePago: condicion.tipoDePago,
  unidadDelSalario: condicion.unidadDelSalario,
  salarioBase: condicion.salarioBase === null ? null : aCentavos(condicion.salarioBase),
  actividad: condicion.actividad,
});

/** La relación con lo de su última condición y de su persona, tal como la liquida el finiquito. */
function relacionPorLiquidar(
  datos: { relacion: FilaDeRelacion; condicion: FilaDeCondicion; derivados: DerivadosDeLaLiquidacion },
  trabajador: typeof trabajadores.$inferSelect,
): RelacionPorLiquidar {
  const { relacion, condicion, derivados } = datos;
  return {
    ...datosDeLaCondicion(condicion),
    trabajadorId: relacion.trabajadorId,
    relacionId: relacion.id,
    datosIncompletos: trabajador.datosIncompletos,
    fechaDeInicio: relacion.fechaDeInicio,
    antiguedadDesde: relacion.antiguedadDesde,
    fechaDeFin: relacion.fechaDeFin ?? '',
    causaDeFin: relacion.causaDeFin ?? 'otra',
    tipoDeContrato: relacion.tipoDeContrato,
    modalidadDelPlazo: relacion.modalidadDelPlazo,
    fechaDeFinEstimada: relacion.fechaDeFinEstimada,
    ...derivados,
    afiliadoIgss: trabajador.afiliadoIgss,
    esMadre: trabajador.esMadre,
  };
}

const novedadDeFiniquito = (fila: typeof novedades.$inferSelect): NovedadDeFiniquito => ({
  id: fila.id,
  fecha: fila.fecha,
  clase: fila.clase,
  motivoDeAusencia: null,
  conceptoId: fila.conceptoId,
  cantidad: null,
  monto: fila.monto,
  periodoDePrestacion: fila.periodoDePrestacion,
  registradaPor: fila.creadoPor,
});

/** Lo que de la relación sale de su puesto, de sus novedades y de las otras relaciones de la persona. */
function derivadosDe(
  relacion: FilaDeRelacion,
  fuentes: { naturalezas: Map<string, DerivadosDeRelacion>; sinFiniquito: Set<string> },
): DerivadosDeLaLiquidacion {
  const derivado = fuentes.naturalezas.get(relacion.id);
  return {
    posibleContratoIndefinido:
      derivado === undefined
        ? false
        : esPosibleContratoIndefinido({ ...derivado, tipoDeContrato: relacion.tipoDeContrato }),
    relacionAnteriorSinFiniquito: fuentes.sinFiniquito.has(relacion.id),
  };
}

/** Las relaciones del rango que ya tienen finiquito vigente en otra planilla (no se liquidan dos veces). */
async function yaLiquidadas(planilla: PlanillaParaLeer, relacionIds: string[]): Promise<Set<string>> {
  if (relacionIds.length === 0) return new Set();
  const filas = await transaccionEnCurso()
    .select({ relacionId: recibos.relacionId })
    .from(recibos)
    .where(
      and(
        eq(recibos.tipoDePlanilla, 'finiquito'),
        eq(recibos.vigente, true),
        inArray(recibos.relacionId, relacionIds),
        ne(recibos.planillaId, planilla.planillaId),
      ),
    );
  return new Set(filas.map(({ relacionId }) => relacionId));
}

/** Lee las relaciones terminadas en el rango de una planilla de finiquito, bajo la seguridad por empresa, localidad y grupo (RLS). */
export class LectorDeRelacionesPorLiquidarDrizzle implements LectorDeRelacionesPorLiquidar {
  async leer(planilla: PlanillaParaLeer): Promise<RelacionPorLiquidar[]> {
    const transaccion = transaccionEnCurso();
    const filas = await transaccion
      .select({ relacion: relacionesLaborales, trabajador: trabajadores })
      .from(relacionesLaborales)
      .innerJoin(trabajadores, eq(trabajadores.id, relacionesLaborales.trabajadorId))
      .where(between(relacionesLaborales.fechaDeFin, planilla.desde, planilla.hasta))
      .orderBy(relacionesLaborales.fechaDeFin, relacionesLaborales.id);
    const ids = filas.map(({ relacion }) => relacion.id);
    const liquidadas = await yaLiquidadas(planilla, ids);
    const ultimas = await this.ultimasCondiciones(ids);
    const derivadas = await derivadosDeRelaciones(filas.map(({ relacion }) => relacion));
    const naturalezas = new Map(filas.map(({ relacion }, i) => [relacion.id, derivadas[i]!]));
    const sinFiniquito = await relacionesAnterioresSinFiniquito(filas.map(({ relacion }) => relacion));
    return filas.flatMap(({ relacion, trabajador }) => {
      const condicion = ultimas.get(relacion.id);
      const entra = condicion?.grupoDePagoId === planilla.grupoDePagoId && !liquidadas.has(relacion.id);
      const derivados = derivadosDe(relacion, { naturalezas, sinFiniquito });
      return entra && condicion !== undefined && relacion.causaDeFin !== null
        ? [relacionPorLiquidar({ relacion, condicion, derivados }, trabajador)]
        : [];
    });
  }

  async contarTodas(planilla: PlanillaParaLeer): Promise<number> {
    const respuesta = await transaccionEnCurso().execute<{ total: number }>(
      sql`select planilla.relaciones_por_liquidar(${planilla.grupoDePagoId}::uuid, ${planilla.desde}::date, ${planilla.hasta}::date, ${planilla.planillaId}::uuid) as total`,
    );
    return Number(respuesta.rows[0]?.total ?? 0);
  }

  async novedadesDeMonto(
    planilla: PlanillaParaLeer,
    trabajadorIds: string[],
  ): Promise<Map<string, NovedadDeFiniquito[]>> {
    const resultado = new Map<string, NovedadDeFiniquito[]>();
    if (trabajadorIds.length === 0) return resultado;
    const filas = await transaccionEnCurso()
      .select()
      .from(novedades)
      .where(
        and(
          eq(novedades.estado, 'vigente'),
          eq(novedades.clase, 'monto'),
          inArray(novedades.trabajadorId, trabajadorIds),
          lte(novedades.fecha, planilla.hasta),
          or(isNull(novedades.planillaId), eq(novedades.planillaId, planilla.planillaId)),
        ),
      )
      .orderBy(novedades.fecha, novedades.id);
    for (const fila of filas) {
      resultado.set(fila.trabajadorId, [...(resultado.get(fila.trabajadorId) ?? []), novedadDeFiniquito(fila)]);
    }
    return resultado;
  }

  /** La condición más reciente de cada relación (la que rige al terminar). */
  private async ultimasCondiciones(relacionIds: string[]): Promise<Map<string, FilaDeCondicion>> {
    const ultimas = new Map<string, FilaDeCondicion>();
    if (relacionIds.length === 0) return ultimas;
    const filas = await transaccionEnCurso()
      .select()
      .from(condiciones)
      .where(inArray(condiciones.relacionId, relacionIds))
      .orderBy(desc(condiciones.vigenteDesde));
    for (const fila of filas) if (!ultimas.has(fila.relacionId)) ultimas.set(fila.relacionId, fila);
    return ultimas;
  }
}
