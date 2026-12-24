import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { fraccion } from '../../../dominio/calculo/fraccion.js';
import {
  estimarLosRenglones,
  type EstimadoDelRenglon,
} from '../../../dominio/dias-de-cuadrilla/estimado-de-los-renglones.js';
import type { PlanDeLaPersona } from '../../../dominio/dias-de-cuadrilla/plan-del-dia.js';
import type { ReglasDelEstimado } from '../../puertos/puertos-del-estimado.js';
import type { CondicionDelDia, FormaLeida } from '../../puertos/puertos-de-dias.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';

export type DependenciasDelEstimado = Pick<DependenciasDeDias, 'cifras' | 'estimado' | 'minimos'>;

export interface DiaPorEstimar {
  fecha: string;
  planes: PlanDeLaPersona[];
  condiciones: Map<string, CondicionDelDia>;
  /** La actividad de la labor de cada forma, para su mínimo. */
  formas: ReadonlyMap<string, Pick<FormaLeida, 'actividad'>>;
}

interface Cifras {
  dia: DiaPorEstimar;
  reglas: ReglasDelEstimado;
  recargo: ReturnType<typeof fraccion>;
  minimos: Map<string, Promise<string | null>>;
}

/** El mayor de los mínimos de las labores de la persona; sin labor o sin actividad, el de su condición (§4.4). */
async function minimoDe(
  { minimos }: Pick<DependenciasDelEstimado, 'minimos'>,
  { plan, condicion }: { plan: PlanDeLaPersona; condicion: CondicionDelDia },
  { dia, minimos: buscados }: Cifras,
): Promise<number | null> {
  const suyas = plan.persona.renglones.map((r) => dia.formas.get(r.deLaForma.id)!.actividad);
  const actividades = new Set((suyas.length ? suyas : [null]).map((a) => a ?? condicion.actividad));
  let mayor: number | null = null;
  for (const actividad of actividades) {
    const llave = `${actividad}|${condicion.departamentoCodigo}`;
    const consulta = { actividad, departamentos: [condicion.departamentoCodigo], fecha: dia.fecha };
    const diario = await (buscados.get(llave) ?? buscados.set(llave, minimos.diario(consulta)).get(llave)!);
    if (diario !== null) mayor = Math.max(mayor ?? 0, aCentavos(diario));
  }
  return mayor;
}

async function estimarA(
  dependencias: DependenciasDelEstimado,
  plan: PlanDeLaPersona,
  cifras: Cifras,
): Promise<EstimadoDelRenglon[]> {
  const condicion = cifras.dia.condiciones.get(plan.persona.trabajadorId)!;
  const { tipoDePago, jornada, horasSemanales, actividad, salarioBase, unidadDelSalario } = condicion;
  const base = salarioBase === null ? null : aCentavos(salarioBase);
  return estimarLosRenglones(plan, {
    condicion: { tipoDePago, jornada, horasSemanales, actividad, salarioBase: base, unidadDelSalario },
    valorDelConceptoPorDia: condicion.valorDelConceptoPorDia,
    minimoDiario: await minimoDe(dependencias, { plan, condicion }, cifras),
    recargo: cifras.recargo,
    reglas: cifras.reglas,
  });
}

/** El estimado de cada renglón, por persona: se calcula al guardar y solo lo lee el costo de la siembra (§10.4). */
export async function estimarElDia(
  dependencias: DependenciasDelEstimado,
  operador: Operador,
  dia: DiaPorEstimar,
): Promise<Map<string, EstimadoDelRenglon[]>> {
  const pct = (await dependencias.cifras.parametro('recargo_hora_extra_pct', dia.fecha)).valor;
  const cifras: Cifras = {
    dia,
    reglas: await dependencias.estimado.reglas(operador),
    recargo: fraccion(10_000 + aCentavos(pct), 10_000),
    minimos: new Map(),
  };
  const estimados = new Map<string, EstimadoDelRenglon[]>();
  for (const plan of dia.planes) {
    if (plan.persona.renglones.length === 0) continue;
    estimados.set(plan.persona.trabajadorId, await estimarA(dependencias, plan, cifras));
  }
  return estimados;
}
