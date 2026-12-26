import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { centavosDeTexto } from '../calculo/dinero.js';
import { fraccion, por } from '../calculo/fraccion.js';
import type { NovedadDelPlan } from './novedades-de-la-persona.js';
import { DIA_ENTERO } from './partes-del-dia.js';
import { conSueldo, type PersonaDelDia, type PersonaPartida, type RenglonDeLaPersona } from './persona-del-dia.js';
import { repartirTotal } from './reparto-de-total.js';

/**
 * El sábado de medio día que es la jornada normal de la finca (causa `horario_normal`, §6.4): cuenta y paga un día
 * entero, aunque se anoten las horas que de verdad se trabajaron.
 */
export const esHorarioNormal = ({ causa }: Pick<PersonaDelDia, 'causa'>): boolean => causa === 'horario_normal';

const primeraQueOcupa = ({ renglones }: PersonaDelDia): number => renglones.findIndex((r) => !r.seSumaAlDia);

/** Lo que ocupa su día son solo labores por hora: se pagan sus horas y aparte lo que falta para el día. */
function soloPorHora({ renglones }: PersonaDelDia): boolean {
  const ocupan = renglones.filter((r) => !r.seSumaAlDia);
  return ocupan.length > 0 && ocupan.every(({ forma }) => forma === 'hora');
}

/**
 * Las partes con que se paga y se valora: las de lo trabajado llevadas a un día entero, en la misma proporción. A quien
 * solo trabajó por hora se le dejan las suyas: lo que falta lo pone `complementoPorHora`.
 */
export function comoDiaEntero(partida: PersonaPartida): PersonaPartida {
  const { persona, partes } = partida;
  if (!esHorarioNormal(persona) || soloPorHora(persona) || partes.trabajada === 0) return partida;
  const escritas = partes.partes.reduce((a, b) => a + b, 0);
  const total = Math.round((escritas * DIA_ENTERO) / partes.trabajada);
  return {
    persona,
    partes: { ...partes, trabajada: DIA_ENTERO, partes: repartirTotal(total, partes.partes) },
  };
}

/** El precio de la hora por las horas de su jornada, hacia arriba al centavo; nulo es el jornal de la persona. */
function precioDelDiaPorHora({ deLaForma, precio }: RenglonDeLaPersona, jornada: number): string | null | undefined {
  if (deLaForma.usaJornalDeLaPersona) return null;
  if (!precio) return undefined;
  const { num, den } = por(centavosDeTexto(precio.precio), fraccion(jornada, 100));
  return deCentavos(Number((num + den - 1n) / den));
}

/**
 * Por hora, la parte del día que falta para la jornada, a su precio (el de la primera labor por hora). Nulo si no toca o
 * si esa labor todavía no tiene precio: nace cuando se le ponga.
 */
export function complementoPorHora({ persona, partes }: PersonaPartida): NovedadDelPlan | null {
  const cantidad = DIA_ENTERO - partes.trabajada;
  if (!esHorarioNormal(persona) || conSueldo(persona) || !soloPorHora(persona) || cantidad <= 0) return null;
  const renglon = primeraQueOcupa(persona);
  const precio = precioDelDiaPorHora(persona.renglones[renglon]!, persona.jornada);
  if (precio === undefined) return null;
  const datos = { clase: 'dias' as const, conceptoId: persona.conceptoDelJornal, cantidad, precio, renglon };
  return { ...datos, parteDelDia: null, parteGarantizada: null };
}
