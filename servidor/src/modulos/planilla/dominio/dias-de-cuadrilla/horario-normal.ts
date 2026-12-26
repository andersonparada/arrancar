import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { centavosDeTexto } from '../calculo/dinero.js';
import { fraccion, por } from '../calculo/fraccion.js';
import type { NovedadDelPlan } from './novedades-de-la-persona.js';
import { DIA_ENTERO } from './partes-del-dia.js';
import { conSueldo, type PersonaDelDia, type PersonaPartida, type RenglonDeLaPersona } from './persona-del-dia.js';
import { precioQueFalta } from './pendientes-del-dia.js';
import { repartirTotal } from './reparto-de-total.js';

/**
 * El sábado de medio día que es la jornada normal de la finca (causa `horario_normal`, §6.4): cuenta y paga un día
 * entero, aunque se anoten las horas que de verdad se trabajaron.
 */
export const esHorarioNormal = ({ causa, horasCortas }: Pick<PersonaDelDia, 'causa' | 'horasCortas'>): boolean =>
  causa === 'horario_normal' && !horasCortas;

/**
 * Las partes de lo que ocupa su día, llevadas a un día entero en la misma proporción. Si ya cubrían lo trabajado (salvo
 * una diezmilésima de redondeo por labor) suman justo un día; lo que se suma al día no se toca.
 */
function partesEnteras({ persona, partes }: PersonaPartida): number[] {
  const suyas = persona.renglones.map((r, i) => (r.seSumaAlDia ? 0 : partes.partes[i]!));
  const ocupadas = suyas.reduce((a, b) => a + b, 0);
  const cubre = ocupadas >= partes.trabajada - persona.renglones.length;
  const total = cubre ? DIA_ENTERO : Math.round((ocupadas * DIA_ENTERO) / partes.trabajada);
  const enteras = repartirTotal(total, suyas);
  return persona.renglones.map((r, i) => (r.seSumaAlDia ? partes.partes[i]! : enteras[i]!));
}

/** Las partes con que se paga y se valora: las de lo trabajado llevadas a un día entero. */
export function comoDiaEntero(partida: PersonaPartida): PersonaPartida {
  const { persona, partes } = partida;
  if (!esHorarioNormal(persona) || partes.trabajada === 0) return partida;
  return { persona, partes: { ...partes, trabajada: DIA_ENTERO, partes: partesEnteras(partida) } };
}

/** El precio de la hora por las horas de su jornada, hacia arriba al centavo; nulo es el jornal de la persona. */
function precioDelDiaPorHora({ deLaForma, precio }: RenglonDeLaPersona, jornada: number): string | null {
  if (deLaForma.usaJornalDeLaPersona) return null;
  const { num, den } = por(centavosDeTexto(precio!.precio), fraccion(jornada, 100));
  return deCentavos(Number((num + den - 1n) / den));
}

export interface LaborPorHora {
  renglon: number;
  /** Diezmilésimas de día que faltan para que su parte llegue a la del día entero. */
  falta: number;
}

/** La novedad por día que completa una labor por hora, a su precio; nula si no toca o si todavía no tiene precio. */
export function loQueFalta(persona: PersonaDelDia, { renglon, falta }: LaborPorHora): NovedadDelPlan | null {
  const suyo = persona.renglones[renglon]!;
  if (falta <= 0 || precioQueFalta(persona, suyo) !== null) return null;
  const precio = precioDelDiaPorHora(suyo, persona.jornada);
  const datos = { clase: 'dias' as const, conceptoId: persona.conceptoDelJornal, cantidad: falta, precio, renglon };
  return { ...datos, parteDelDia: null, parteGarantizada: null };
}

/**
 * Por hora, cada labor completa su parte del día ordinario a su precio: las horas anotadas conservan la parte trabajada
 * y lo que falta nace aparte (si no tiene precio, cuando se le ponga). `cuales` limita a esas posiciones.
 */
export function completarLasHoras(partida: PersonaPartida, novedades: NovedadDelPlan[], cuales?: ReadonlySet<number>) {
  const { persona, partes } = partida;
  if (!esHorarioNormal(persona) || conSueldo(persona) || partes.trabajada === 0) return;
  const enteras = partesEnteras(partida);
  persona.renglones.forEach((r, i) => {
    if (r.forma !== 'hora' || r.seSumaAlDia || cuales?.has(i) === false) return;
    const anotadas = novedades.find((n) => n.clase === 'horas_ordinarias' && n.renglon === i);
    if (anotadas) anotadas.parteDelDia = partes.partes[i]!;
    const complemento = loQueFalta(persona, { renglon: i, falta: enteras[i]! - partes.partes[i]! });
    if (complemento) novedades.push(complemento);
  });
}
