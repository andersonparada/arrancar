import { porcentajesSumadosDe } from '../calculo/dinero.js';
import { ultimoDiaDelMes } from '../periodos-de-planilla.js';
import type { MinimoDeLey } from '../salario-minimo.js';
import type {
  AjusteDePersona,
  BaseMinimaPorPeriodo,
  MotivoDeRevision,
  PersonaDelMes,
} from './datos-de-la-cuota-minima.js';
import { diasDe, enRelacion } from './periodos-del-mes.js';

/** Lo que la ley dice para estimar a una persona: su circunscripción, el mínimo de cada fecha y las tasas. */
export interface ReglaDeLaCuotaMinima {
  mes: string;
  base: BaseMinimaPorPeriodo;
  /** Las tasas laboral y patronal vigentes, como las escribe la ley (`"4.83"`). */
  tasas: readonly string[];
  circunscripcion: number | null;
  minimoDe: (fecha: string) => MinimoDeLey;
  /** Vista previa de un mes en curso: el salario está incompleto y no se compara con el mes entero. */
  parcial?: boolean;
  /** Los días de los períodos que se declaran (para quien cobra por semana o catorcena). */
  diasDelPeriodo: readonly string[];
}

interface Medida {
  baseCentavos: number;
  dias: number;
  total: number;
}

/** El mínimo mensual por la parte del mes calendario que duró la relación. */
function baseDelMes(persona: PersonaDelMes, regla: ReglaDeLaCuotaMinima): Medida {
  const fin = ultimoDiaDelMes(regla.mes);
  const delMes = diasDe([{ desde: regla.mes, hasta: fin }]);
  const dias = delMes.filter((dia) => enRelacion(persona.relaciones, dia)).length;
  const base = Math.round((regla.minimoDe(fin).mensual * dias) / delMes.length);
  return { baseCentavos: base, dias, total: delMes.length };
}

/** La suma del mínimo diario de cada día de relación dentro de los períodos que se declaran. */
function basePorDias(persona: PersonaDelMes, regla: ReglaDeLaCuotaMinima): Medida {
  const dias = regla.diasDelPeriodo.filter((dia) => enRelacion(persona.relaciones, dia));
  const base = dias.reduce((suma, dia) => suma + regla.minimoDe(dia).diario, 0);
  return { baseCentavos: base, dias: dias.length, total: regla.diasDelPeriodo.length };
}

const cobraPorSemanas = ({ periodicidad }: PersonaDelMes): boolean =>
  periodicidad === 'semanal' || periodicidad === 'catorcenal';

/**
 * Lo que paga de más el patrono para llegar a la contribución mínima. Se decide por salario: si alcanza la base, no hay
 * ajuste aunque los centavos de las cuotas no cuadren.
 */
export function ajusteDe(persona: PersonaDelMes, baseCentavos: number, tasas: readonly string[]): number {
  if (persona.salarioCentavos >= baseCentavos) return 0;
  return Math.max(0, porcentajesSumadosDe(baseCentavos, tasas) - persona.cuotasCentavos);
}

function motivosDeRevision(persona: PersonaDelMes, circunscripcion: number | null): MotivoDeRevision[] {
  const motivos: [MotivoDeRevision, boolean][] = [
    ['sin_pago_en_el_mes', !persona.conPagos],
    ['sin_circunscripcion', circunscripcion === null],
    ['varias_condiciones', persona.variasCondiciones],
    ['suspension_en_el_mes', persona.conSuspension],
  ];
  return motivos.filter(([, hay]) => hay).map(([motivo]) => motivo);
}

/** Los datos de la persona que se congelan, sin estimado. */
export function sinEstimar(persona: PersonaDelMes, circunscripcion: number | null): AjusteDePersona {
  const { trabajadorId, nombre, destino, localidadId, actividad, salarioCentavos, cuotasCentavos } = persona;
  return {
    ...{ trabajadorId, nombre, destino, localidadId, actividad, circunscripcion, salarioCentavos, cuotasCentavos },
    baseCentavos: 0,
    baseMesCompletoCentavos: 0,
    diasDeRelacion: 0,
    diasDelPeriodo: 0,
    calculado: false,
    ajusteCentavos: 0,
    ajusteMaximoCentavos: 0,
    revisar: motivosDeRevision(persona, circunscripcion),
  };
}

/**
 * El estimado de una persona (`docs/modulos/diseno-planilla.md`, PL-IGSS-MIN): semana y catorcena por los días del
 * período (o el mes completo, según la empresa); mensual y quincenal, por el mes. El máximo es el del mes completo. En la
 * vista previa parcial van siempre los días aprobados y no hay máximo. Sin pago en el mes o sin circunscripción no se
 * estima. Es un estimado: manda la cifra del portal.
 */
export function estimarPersona(persona: PersonaDelMes, regla: ReglaDeLaCuotaMinima): AjusteDePersona {
  if (!persona.conPagos || regla.circunscripcion === null) return sinEstimar(persona, regla.circunscripcion);
  const completo = baseDelMes(persona, regla);
  const porDias = cobraPorSemanas(persona) && (regla.parcial === true || regla.base === 'por_dias');
  const medida = porDias ? basePorDias(persona, regla) : completo;
  const ajuste = ajusteDe(persona, medida.baseCentavos, regla.tasas);
  const delMesCompleto = regla.parcial ? 0 : ajusteDe(persona, completo.baseCentavos, regla.tasas);
  return {
    ...sinEstimar(persona, regla.circunscripcion),
    baseCentavos: medida.baseCentavos,
    baseMesCompletoCentavos: completo.baseCentavos,
    diasDeRelacion: medida.dias,
    diasDelPeriodo: medida.total,
    calculado: true,
    ajusteCentavos: ajuste,
    ajusteMaximoCentavos: Math.max(ajuste, delMesCompleto),
  };
}

/** Lo que suman los estimados de las personas. */
export function totalesDelEstimado(personas: readonly AjusteDePersona[]) {
  return {
    ajusteCentavos: personas.reduce((suma, { ajusteCentavos }) => suma + ajusteCentavos, 0),
    ajusteMaximoCentavos: personas.reduce((suma, { ajusteMaximoCentavos }) => suma + ajusteMaximoCentavos, 0),
  };
}
