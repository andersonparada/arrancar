import { unoPorUno } from '../../core/compartido/aplicacion/concurrencia.js';
import { asuetosDeLaPersona, type AsuetoConcedido } from '../dominio/asuetos-por-fiesta-local.js';
import {
  esSemanal,
  periodoDeLaComision,
  type CuandoSeGano,
  type HistoriaDeComisiones,
} from '../dominio/calculo/periodo-ganado.js';
import {
  aniosDelPeriodo,
  DIAS_PREVIOS,
  primerDiaDelMes,
  sumarDias,
  type Periodo,
} from '../dominio/periodos-de-planilla.js';
import type { CalendarioLaboralDePlanilla } from './calendario-laboral-de-planilla.js';
import type { FiestaDeLaLocalidad, LectorDeFiestas } from './puertos/puertos-de-calculo.js';
import type { ComisionesGuardadas, LectorDeComisionesGuardadas } from './puertos/puertos-de-comisiones.js';

export interface DependenciasDeLaHistoriaDeComisiones {
  guardadas: Pick<LectorDeComisionesGuardadas, 'de'>;
  calendario: Pick<CalendarioLaboralDePlanilla, 'asuetosDelAnio'>;
  fiestas: LectorDeFiestas;
  asuetosDeLaEmpresa(localidadIds: string[]): Promise<AsuetoConcedido[]>;
}

export interface PersonaConComisiones {
  trabajadorId: string;
  localidadId: string;
  esMadre: boolean;
}

/**
 * Qué días hay que leer para una planilla: desde el mes en que empieza, las semanas previas y lo más viejo en que se
 * ganó alguna de las comisiones que paga; hasta lo último que estas cubren (la de una semana, la siguiente).
 */
export function rangoGanado(planilla: Periodo, anotadas: readonly CuandoSeGano[]): Periodo {
  const ganadas = anotadas.map((anotada) => periodoDeLaComision(anotada, planilla));
  const desde = [
    primerDiaDelMes(planilla.desde),
    sumarDias(planilla.desde, -DIAS_PREVIOS),
    ...ganadas.map((ganada) => ganada.desde),
  ].sort()[0]!;
  const cubiertos = ganadas.map((ganada) => (esSemanal(ganada) ? sumarDias(ganada.hasta, 7) : ganada.hasta));
  return { desde, hasta: [planilla.hasta, ...cubiertos].sort().at(-1)! };
}

interface Fuentes {
  fiestas: readonly FiestaDeLaLocalidad[];
  deLaEmpresa: readonly AsuetoConcedido[];
  deLey: Parameters<typeof asuetosDeLaPersona>[0];
  rango: Periodo;
}

const historiaDe = (
  persona: PersonaConComisiones,
  guardadas: ComisionesGuardadas,
  { fiestas, deLaEmpresa, deLey, rango }: Fuentes,
): HistoriaDeComisiones => ({
  ...guardadas,
  asuetos: asuetosDeLaPersona(deLey, {
    localidadId: persona.localidadId,
    fiestas,
    deLaEmpresa,
    periodo: rango,
    esMadre: persona.esMadre,
  }),
});

/** Lo de los días en que se ganaron las comisiones de cada persona, aunque sean anteriores a la planilla (PL-COM-d). */
export class HistoriaDeLasComisiones {
  constructor(private readonly dependencias: DependenciasDeLaHistoriaDeComisiones) {}

  async de(
    planillaId: string,
    personas: readonly PersonaConComisiones[],
    rango: Periodo,
  ): Promise<Map<string, HistoriaDeComisiones>> {
    const { guardadas, calendario, fiestas, asuetosDeLaEmpresa } = this.dependencias;
    const trabajadorIds = [...new Set(personas.map(({ trabajadorId }) => trabajadorId))];
    const localidades = [...new Set(personas.map(({ localidadId }) => localidadId))];
    const leidas = await guardadas.de({ planillaId, trabajadorIds, rango });
    const delAnio = await unoPorUno(aniosDelPeriodo(rango), (anio) => calendario.asuetosDelAnio(anio));
    const fuentes = {
      fiestas: await fiestas.activasDe(localidades),
      deLaEmpresa: await asuetosDeLaEmpresa(localidades),
      deLey: delAnio.flat(),
      rango,
    };
    return new Map(
      personas.flatMap((persona) => {
        const suyas = leidas.get(persona.trabajadorId);
        return suyas ? [[persona.trabajadorId, historiaDe(persona, suyas, fuentes)] as const] : [];
      }),
    );
  }
}
