import type { ModoDeCantidad } from './datos-del-dia.js';
import { conCausaDelDiaCorto } from './dia-corto.js';
import { seTrabajoEnDescanso } from './descanso-o-asueto.js';
import { DiaNoSePuedeGuardar } from './errores-de-dia.js';
import { exigirBienEscrito } from './exigencias-del-dia.js';
import { revisarHoras, type RevisionDelPlan } from './horas-por-revisar.js';
import { novedadesDeLaPersona, type ConceptosDelDia, type NovedadesDeLaPersona } from './novedades-de-la-persona.js';
import { partirElDia, type PartesDeLaPersona } from './partes-del-dia.js';
import { jornadaDelDia, type PersonaDelDia, type PersonaPartida, type RenglonDeLaPersona } from './persona-del-dia.js';
import { repartirTotal } from './reparto-de-total.js';

export interface TotalDeTarjeta {
  modoDeCantidad: ModoDeCantidad | null;
  /** Centésimas; nulo si todavía no se escribió. */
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
  revisiones: RevisionDelPlan[];
  /** Hizo horas extra en una labor peligrosa, a destajo y en descanso: no hay revisión de pago, pero se avisa. */
  extrasPeligrosasSinRevision?: boolean;
}

function partir(persona: PersonaDelDia): PersonaPartida {
  const partes = partirElDia(persona.renglones, { ...persona, jornada: jornadaDelDia(persona) });
  const renglones = persona.renglones.map((r, i) => ({ ...r, horasExtraDeLaLabor: partes.extras[i]! }));
  return { persona: { ...conCausaDelDiaCorto(persona, partes.trabajada), renglones }, partes };
}

interface DeLaTarjeta {
  persona: PersonaDelDia;
  renglon: RenglonDeLaPersona;
  parte: number;
}

/** Con menos de una centésima para alguien no hay qué anotarle: se dice por qué, no que falta la cantidad. */
function exigirQueAlcance(total: number, suyos: DeLaTarjeta[], reparto: number[]): void {
  const sinNada = suyos.find((_, i) => reparto[i] === 0);
  if (!sinNada) return;
  const { persona, renglon } = sinNada;
  throw new DiaNoSePuedeGuardar(
    'total_no_alcanza',
    `El total de ${total / 100} ${renglon.deLaForma.unidad} no alcanza: a ${persona.nombre} le toca menos de una centésima en ${renglon.deLaForma.labor}. Revise el total o escriba lo de cada uno.`,
  );
}

/** «Total del grupo»: se reparte entre quienes están en la tarjeta, en el orden en que vienen (§6.8). */
function repartirTotales(partidas: PersonaPartida[], tarjetas: TotalDeTarjeta[], reglas: ReglasDelPlan): void {
  tarjetas.forEach(({ modoDeCantidad, totalDelGrupo }, tarjeta) => {
    if (modoDeCantidad !== 'total_del_grupo' || totalDelGrupo === null) return;
    const suyos = partidas.flatMap(({ persona, partes }) =>
      persona.renglones.flatMap((renglon, i) =>
        renglon.tarjeta === tarjeta ? [{ persona, renglon, parte: partes.partes[i]! }] : [],
      ),
    );
    const porJornales = reglas.repartoDeUnidades === 'segun_jornales' && suyos.some(({ parte }) => parte > 0);
    const reparto = repartirTotal(
      totalDelGrupo,
      suyos.map(({ parte }) => (porJornales ? parte : 1)),
    );
    exigirQueAlcance(totalDelGrupo, suyos, reparto);
    suyos.forEach(({ renglon }, i) => (renglon.cantidad = reparto[i]!));
  });
}

/** A destajo, lo producido en todo el tiempo ya trae sus horas extra: en descanso o asueto no se piden aparte. */
function loCubreLoProducido({ renglones }: PersonaDelDia): boolean {
  const ocupan = renglones.filter((r) => !r.seSumaAlDia);
  return ocupan.length > 0 && ocupan.every(({ forma }) => forma === 'destajo');
}

/** En un asueto o descanso trabajado no nace ninguna novedad: lo revisa la oficina (§6.7). */
function planDelPresente(partida: PersonaPartida, reglas: ReglasDelPlan): PlanDeLaPersona {
  exigirBienEscrito(partida);
  const { persona, partes } = partida;
  const { pagable, revision } = revisarHoras(partida, reglas.jornadaTotalMaxima);
  const deHoras = revision ? [revision] : [];
  if (seTrabajoEnDescanso(persona.descanso, partes.trabajada)) {
    const cubierto = loCubreLoProducido(persona);
    return {
      ...{ persona, partes, novedades: [], pagaA: persona.renglones.map(() => null) },
      revisiones: [{ causa: 'descanso_o_asueto' as const, horas: null }, ...(cubierto ? [] : deHoras)],
      extrasPeligrosasSinRevision: cubierto && revision?.causa === 'horas_en_labor_peligrosa',
    };
  }
  return { persona, partes, ...novedadesDeLaPersona(pagable, reglas.conceptos), revisiones: deHoras };
}

/**
 * Lo que se guarda de cada persona: su parte del día, lo de cada tarjeta, sus novedades y lo que queda por revisar. Las
 * presentes van en el orden de la lista.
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
    if (!partida) return { persona, partes: null, novedades: [], pagaA: [], revisiones: [] };
    return planDelPresente(partida, reglas);
  });
}
