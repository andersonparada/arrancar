import type { ModoDeCantidad } from './datos-del-dia.js';
import { exigirQueSePuedaPagar } from './exigencias-del-dia.js';
import { novedadesDeLaPersona, type ConceptosDelDia, type NovedadesDeLaPersona } from './novedades-de-la-persona.js';
import { partirElDia, type PartesDeLaPersona } from './partes-del-dia.js';
import type { PersonaDelDia, PersonaPartida } from './persona-del-dia.js';
import { repartirTotal } from './reparto-de-total.js';

export interface TotalDeTarjeta {
  modoDeCantidad: ModoDeCantidad | null;
  /** Centésimas. */
  totalDelGrupo: number | null;
}

export interface ReglasDelPlan {
  conceptos: ConceptosDelDia;
  /** Centésimas de hora. */
  jornadaTotalMaxima: number;
  repartoDeUnidades: 'partes_iguales' | 'segun_jornales';
}

export interface PlanDeLaPersona extends NovedadesDeLaPersona {
  persona: PersonaDelDia;
  /** Nulas si no vino. */
  partes: PartesDeLaPersona | null;
}

function partir(persona: PersonaDelDia): PersonaPartida {
  const partes = partirElDia(persona.renglones, persona);
  return { persona, partes };
}

/** «Total del grupo»: se reparte entre quienes están en la tarjeta, en el orden en que vienen (§6.8). */
function repartirTotales(partidas: PersonaPartida[], tarjetas: TotalDeTarjeta[], reglas: ReglasDelPlan): void {
  tarjetas.forEach(({ modoDeCantidad, totalDelGrupo }, tarjeta) => {
    if (modoDeCantidad !== 'total_del_grupo') return;
    const suyos = partidas.flatMap(({ persona, partes }) =>
      persona.renglones.flatMap((renglon, i) =>
        renglon.tarjeta === tarjeta ? [{ renglon, parte: partes.partes[i]! }] : [],
      ),
    );
    const porJornales = reglas.repartoDeUnidades === 'segun_jornales' && suyos.some(({ parte }) => parte > 0);
    const reparto = repartirTotal(
      totalDelGrupo ?? 0,
      suyos.map(({ parte }) => (porJornales ? parte : 1)),
    );
    suyos.forEach(({ renglon }, i) => (renglon.cantidad = reparto[i] || null));
  });
}

/**
 * Lo que se guarda de cada persona: su parte del día, lo de cada tarjeta y sus novedades. Las presentes van en el orden
 * de la lista.
 * @throws DiaNoSePuedeGuardar
 */
export function armarPlanDelDia(
  personas: PersonaDelDia[],
  tarjetas: TotalDeTarjeta[],
  reglas: ReglasDelPlan,
): PlanDeLaPersona[] {
  const partidas = personas.filter(({ situacion }) => situacion === 'presente').map(partir);
  repartirTotales(partidas, tarjetas, reglas);
  const porPersona = new Map(partidas.map((p) => [p.persona.trabajadorId, p]));
  return personas.map((persona) => {
    const partida = porPersona.get(persona.trabajadorId);
    if (!partida) return { persona, partes: null, novedades: [], pagaA: [] };
    exigirQueSePuedaPagar(partida, reglas.jornadaTotalMaxima);
    return { persona, partes: partida.partes, ...novedadesDeLaPersona(partida, reglas.conceptos) };
  });
}
