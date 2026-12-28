import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { fraccion, type Fraccion } from '../dominio/calculo/fraccion.js';
import {
  DIAS_PREVIOS,
  diasDelPeriodo,
  primerDiaDelMes,
  sumarDias,
  type Periodo,
} from '../dominio/periodos-de-planilla.js';
import type { PersonaParaCalcular, PlanillaParaLeer } from './puertos/puertos-de-calculo.js';
import type { ConsultasDeGocesDelCalculo, GoceRegistrado } from './puertos/puertos-de-vacaciones.js';
import type { ValoradorDelGoce } from './valorador-del-goce.js';

export interface DependenciasDeLosGocesDelCalculo {
  goces: ConsultasDeGocesDelCalculo;
  valorador: Pick<ValoradorDelGoce, 'condicion' | 'datos' | 'diario'>;
}

/** Los días de goce de una persona que la planilla no paga, con el salario de un día. */
export type DiasDeGoce = ReadonlyMap<string, Fraccion>;

export interface GocesDeLaPlanilla {
  dias: ReadonlyMap<string, DiasDeGoce>;
  sinPagar: ReadonlySet<string>;
}

export const fechasDe = ({ primerDia, ultimoDia }: GoceRegistrado): string[] =>
  Array.from({ length: diasDelPeriodo({ desde: primerDia, hasta: ultimoDia }) }, (_, i) => sumarDias(primerDia, i));

/**
 * La semana que empezó antes del período y la anterior a su primer asueto también necesitan saber de los goces; la planilla
 * que completa un monto mensual, los de todo su mes.
 */
function rangoDeLosGoces({ desde, hasta }: Periodo): Periodo {
  const previo = sumarDias(desde, -DIAS_PREVIOS);
  const delMes = primerDiaDelMes(hasta);
  return { desde: previo < delMes ? previo : delMes, hasta };
}

/** Lo que una ordinaria o una complementaria necesitan saber de los goces: qué días no son suyos y cuánto valen. */
export class GocesDelCalculo {
  constructor(private readonly dependencias: DependenciasDeLosGocesDelCalculo) {}

  async de(
    operador: Operador,
    planilla: PlanillaParaLeer,
    personas: readonly PersonaParaCalcular[],
  ): Promise<GocesDeLaPlanilla> {
    const { goces } = this.dependencias;
    const ids = personas.map(({ trabajadorId }) => trabajadorId);
    // Antes de leer los goces: registrar o anular uno espera a que la planilla quede guardada.
    await goces.bloquearPersonas(ids);
    const rango = rangoDeLosGoces(planilla);
    const registrados = (await goces.deLasPersonas(ids, rango)).filter(({ pago }) => pago !== 'con_su_sueldo');
    const dias = new Map<string, Map<string, Fraccion>>();
    for (const goce of registrados) {
      const persona = personas.find(({ trabajadorId }) => trabajadorId === goce.trabajadorId);
      const suyos = dias.get(goce.trabajadorId) ?? new Map<string, Fraccion>();
      for (const [fecha, diario] of await this.valorar(operador, { goce, persona })) suyos.set(fecha, diario);
      dias.set(goce.trabajadorId, suyos);
    }
    return { dias, sinPagar: await goces.sinPagar(ids, planilla) };
  }

  /** El salario solo hace falta donde hay séptimo o asueto que promediar: a sueldo no se lee. */
  private async valorar(
    operador: Operador,
    { goce, persona }: { goce: GoceRegistrado; persona: PersonaParaCalcular | undefined },
  ): Promise<[string, Fraccion][]> {
    const fechas = fechasDe(goce);
    const soloSueldo = persona?.tramos.every(({ condicion }) => condicion.tipoDePago === 'sueldo') ?? true;
    if (soloSueldo) return fechas.map((fecha) => [fecha, fraccion(0)]);
    const { valorador } = this.dependencias;
    const condicion = await valorador.condicion(goce);
    const datos = await valorador.datos(operador, goce);
    const { tramos } = await valorador.diario(operador, { condicion, datos, fechas });
    return tramos.flatMap(({ desde, dias, diario }) =>
      Array.from({ length: dias }, (_, i): [string, Fraccion] => [sumarDias(desde, i), diario]),
    );
  }
}
