import { esPosibleContratoIndefinido } from '../../dominio/avisos-de-contrato.js';
import type { RelacionEnCadena } from '../../dominio/calculo/finiquito/tipos.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type { CondicionDeSalario } from '../../aplicacion/puertos/puertos-de-finiquito.js';
import {
  condicionesConConceptoIsr,
  condicionesConPrestacionFija,
  condicionesDeLasRelaciones,
} from './condiciones-de-relaciones.drizzle.js';
import { derivadosDeRelaciones, type DerivadosDeRelacion } from './derivados-de-relaciones.drizzle.js';
import { condicionesDeLaCadena, relacionesEnCadena } from './condiciones-de-la-cadena.drizzle.js';
import { yaLiquidadas } from './relaciones-ya-liquidadas.drizzle.js';
import { relacionesAnterioresSinFiniquito } from './relaciones-anteriores-sin-finiquito.drizzle.js';
import { relacionesDeLasPersonas } from './cadena-de-relaciones.drizzle.js';
import type { relacionesLaborales } from './relaciones-laborales.tablas.js';

export type FilaDeRelacion = typeof relacionesLaborales.$inferSelect;

/** Lo que de la relación sale de otras tablas o de otras relaciones de la persona. */
export interface DerivadosDeLaLiquidacion {
  posibleContratoIndefinido: boolean;
  relacionAnteriorSinFiniquito: boolean;
  conceptoIsrEnLaCondicion: boolean;
  prestacionFijaEnLaCondicion: boolean;
  condicionesDeLaCadena: CondicionDeSalario[];
  cadena: RelacionEnCadena[];
  /** Los salarios de la relación propia, sin alcance de localidad ni de grupo. */
  salarios: CondicionDeSalario[];
}

/** Lo que de una relación sale de las demás relaciones de la persona. */
const deSusRelaciones = (
  id: string,
  fuentes: {
    cadenas: Map<string, CondicionDeSalario[]>;
    salarios: Map<string, CondicionDeSalario[]>;
    enCadena: Map<string, RelacionEnCadena[]>;
  },
) => ({
  condicionesDeLaCadena: fuentes.cadenas.get(id) ?? [],
  salarios: fuentes.salarios.get(id) ?? [],
  cadena: fuentes.enCadena.get(id) ?? [],
});

/** Lo que de la relación sale de su puesto, de sus novedades y de las otras relaciones de la persona. */
export function derivadosDe(
  relacion: FilaDeRelacion,
  fuentes: {
    naturalezas: Map<string, DerivadosDeRelacion>;
    sinFiniquito: Set<string>;
    cadenas: Map<string, CondicionDeSalario[]>;
    enCadena: Map<string, RelacionEnCadena[]>;
    salarios: Map<string, CondicionDeSalario[]>;
    conIsr: boolean;
    conPrestacionFija: boolean;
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
    prestacionFijaEnLaCondicion: fuentes.conPrestacionFija,
    ...deSusRelaciones(relacion.id, fuentes),
  };
}

/** Lo que de las relaciones del rango sale de otras tablas: sus condiciones, el ISR, su naturaleza y las que ya se liquidaron. */
export async function fuentesDeLasRelaciones(planilla: PlanillaParaLeer, relaciones: FilaDeRelacion[]) {
  const ids = relaciones.map(({ id }) => id);
  const condicionesPorRelacion = await condicionesDeLasRelaciones(ids);
  const ultimas = [...condicionesPorRelacion.values()].map((lista) => lista[lista.length - 1]!.id);
  const derivadas = await derivadosDeRelaciones(relaciones);
  const delTrabajador = await relacionesDeLasPersonas([...new Set(relaciones.map(({ trabajadorId }) => trabajadorId))]);
  return {
    liquidadas: await yaLiquidadas(planilla, ids),
    condiciones: condicionesPorRelacion,
    conIsr: await condicionesConConceptoIsr(ultimas),
    conPrestacionFija: await condicionesConPrestacionFija(
      [...condicionesPorRelacion.values()].flat().map(({ id }) => id),
    ),
    salarios: new Map(delTrabajador.map((relacion) => [relacion.id, relacion.condiciones])),
    naturalezas: new Map(relaciones.map((relacion, i) => [relacion.id, derivadas[i]!])),
    sinFiniquito: relacionesAnterioresSinFiniquito(relaciones, delTrabajador),
    cadenas: condicionesDeLaCadena(relaciones, delTrabajador),
    enCadena: relacionesEnCadena(relaciones, delTrabajador),
  };
}
