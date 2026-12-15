import { and, between, eq, inArray, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { esPosibleContratoIndefinido } from '../../dominio/avisos-de-contrato.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type {
  CondicionDeSalario,
  LectorDeRelacionesPorLiquidar,
  NovedadDeFiniquito,
  RelacionPorLiquidar,
} from '../../aplicacion/puertos/puertos-de-finiquito.js';
import {
  condicionesConConceptoIsr,
  condicionesDeLasRelaciones,
  type FilaDeCondicion,
} from './condiciones-de-relaciones.drizzle.js';
import { derivadosDeRelaciones, type DerivadosDeRelacion } from './derivados-de-relaciones.drizzle.js';
import { condicionesDeLaCadena } from './condiciones-de-la-cadena.drizzle.js';
import { relacionesAnterioresSinFiniquito } from './relaciones-anteriores-sin-finiquito.drizzle.js';
import { relacionesDeLasPersonas } from './cadena-de-relaciones.drizzle.js';
import { novedades } from './novedades.tablas.js';
import { recibos } from './recibos.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

type FilaDeRelacion = typeof relacionesLaborales.$inferSelect;

/** Lo que de la relación sale de otras tablas o de otras relaciones de la persona. */
interface DerivadosDeLaLiquidacion {
  posibleContratoIndefinido: boolean;
  relacionAnteriorSinFiniquito: boolean;
  conceptoIsrEnLaCondicion: boolean;
  condicionesDeLaCadena: CondicionDeSalario[];
  /** Los salarios de la relación propia, sin alcance de localidad ni de grupo. */
  salarios: CondicionDeSalario[];
}

const condicionDeSalario = (fila: FilaDeCondicion): CondicionDeSalario => ({
  vigenteDesde: fila.vigenteDesde,
  tipoDePago: fila.tipoDePago,
  unidadDelSalario: fila.unidadDelSalario,
  salarioBase: fila.salarioBase === null ? null : aCentavos(fila.salarioBase),
});

/** Lo que de la condición vigente al terminar decide cómo se liquida. */
const datosDeLaCondicion = (condicion: FilaDeCondicion, todas: CondicionDeSalario[]) => ({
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
  condiciones: todas,
});

/** Lo de la relación misma que decide su liquidación. */
const datosDeLaRelacion = (relacion: FilaDeRelacion) => ({
  trabajadorId: relacion.trabajadorId,
  relacionId: relacion.id,
  fechaDeInicio: relacion.fechaDeInicio,
  antiguedadDesde: relacion.antiguedadDesde,
  fechaDeFin: relacion.fechaDeFin ?? '',
  causaDeFin: relacion.causaDeFin ?? 'otra',
  tipoDeContrato: relacion.tipoDeContrato,
  modalidadDelPlazo: relacion.modalidadDelPlazo,
  fechaDeFinEstimada: relacion.fechaDeFinEstimada,
});

/** La relación con lo de su última condición y de su persona, tal como la liquida el finiquito. */
function relacionPorLiquidar(
  datos: { relacion: FilaDeRelacion; condiciones: FilaDeCondicion[]; derivados: DerivadosDeLaLiquidacion },
  trabajador: typeof trabajadores.$inferSelect,
): RelacionPorLiquidar {
  const { relacion, condiciones, derivados } = datos;
  const { salarios, ...resto } = derivados;
  const condicion = condiciones[condiciones.length - 1]!;
  return {
    ...datosDeLaCondicion(condicion, salarios.length > 0 ? salarios : condiciones.map(condicionDeSalario)),
    ...datosDeLaRelacion(relacion),
    datosIncompletos: trabajador.datosIncompletos,
    ...resto,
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
  fuentes: {
    naturalezas: Map<string, DerivadosDeRelacion>;
    sinFiniquito: Set<string>;
    cadenas: Map<string, CondicionDeSalario[]>;
    salarios: Map<string, CondicionDeSalario[]>;
    conIsr: boolean;
  },
): DerivadosDeLaLiquidacion {
  const derivado = fuentes.naturalezas.get(relacion.id);
  return {
    posibleContratoIndefinido:
      derivado === undefined
        ? false
        : esPosibleContratoIndefinido({ ...derivado, tipoDeContrato: relacion.tipoDeContrato }),
    relacionAnteriorSinFiniquito: fuentes.sinFiniquito.has(relacion.id),
    conceptoIsrEnLaCondicion: fuentes.conIsr,
    condicionesDeLaCadena: fuentes.cadenas.get(relacion.id) ?? [],
    salarios: fuentes.salarios.get(relacion.id) ?? [],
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

/** Lo que de las relaciones del rango sale de otras tablas: sus condiciones, el ISR, su naturaleza y las que ya se liquidaron. */
async function fuentesDeLasRelaciones(planilla: PlanillaParaLeer, relaciones: FilaDeRelacion[]) {
  const ids = relaciones.map(({ id }) => id);
  const condicionesPorRelacion = await condicionesDeLasRelaciones(ids);
  const ultimas = [...condicionesPorRelacion.values()].map((lista) => lista[lista.length - 1]!.id);
  const derivadas = await derivadosDeRelaciones(relaciones);
  const delTrabajador = await relacionesDeLasPersonas([...new Set(relaciones.map(({ trabajadorId }) => trabajadorId))]);
  return {
    liquidadas: await yaLiquidadas(planilla, ids),
    condiciones: condicionesPorRelacion,
    conIsr: await condicionesConConceptoIsr(ultimas),
    salarios: new Map(delTrabajador.map((relacion) => [relacion.id, relacion.condiciones])),
    naturalezas: new Map(relaciones.map((relacion, i) => [relacion.id, derivadas[i]!])),
    sinFiniquito: relacionesAnterioresSinFiniquito(relaciones, delTrabajador),
    cadenas: condicionesDeLaCadena(relaciones, delTrabajador),
  };
}

/** ¿La relación se liquida en esta planilla? Su última condición es del grupo, tiene causa de fin y no se liquidó ya. */
const entraAlFiniquito = (
  datos: { relacion: FilaDeRelacion; condicion: FilaDeCondicion | undefined; planilla: PlanillaParaLeer },
  liquidadas: Set<string>,
): boolean =>
  datos.condicion?.grupoDePagoId === datos.planilla.grupoDePagoId &&
  datos.relacion.causaDeFin !== null &&
  !liquidadas.has(datos.relacion.id);

/** Lee las relaciones terminadas en el rango de una planilla de finiquito, bajo la seguridad por empresa, localidad y grupo (RLS). */
export class LectorDeRelacionesPorLiquidarDrizzle implements LectorDeRelacionesPorLiquidar {
  async leer(planilla: PlanillaParaLeer): Promise<RelacionPorLiquidar[]> {
    const filas = await transaccionEnCurso()
      .select({ relacion: relacionesLaborales, trabajador: trabajadores })
      .from(relacionesLaborales)
      .innerJoin(trabajadores, eq(trabajadores.id, relacionesLaborales.trabajadorId))
      .where(between(relacionesLaborales.fechaDeFin, planilla.desde, planilla.hasta))
      .orderBy(relacionesLaborales.fechaDeFin, relacionesLaborales.id);
    const fuentes = await fuentesDeLasRelaciones(
      planilla,
      filas.map(({ relacion }) => relacion),
    );
    return filas.flatMap(({ relacion, trabajador }) => {
      const lista = fuentes.condiciones.get(relacion.id) ?? [];
      const condicion = lista[lista.length - 1];
      if (!entraAlFiniquito({ relacion, condicion, planilla }, fuentes.liquidadas)) return [];
      const derivados = derivadosDe(relacion, { ...fuentes, conIsr: fuentes.conIsr.has(condicion!.id) });
      return [relacionPorLiquidar({ relacion, condiciones: lista, derivados }, trabajador)];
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
}
