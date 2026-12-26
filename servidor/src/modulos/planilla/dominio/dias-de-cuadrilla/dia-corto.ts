import { loQueFalta } from './horario-normal.js';
import type { CausaDelDiaIncompleto } from './datos-del-dia.js';
import type { NovedadDelPlan } from './novedades-de-la-persona.js';
import { DIA_ENTERO } from './partes-del-dia.js';
import { conSueldo, jornadaDelDia, type PersonaDelDia, type PersonaPartida } from './persona-del-dia.js';

/**
 * El día con horario corto (`diseno-dia-de-la-cuadrilla.md` §6.4, paso 2): la parte se mide sobre las horas de ese día y
 * la proporción contra la jornada se guarda aparte.
 */

/** Se aplica a quien tiene una jornada mayor y a quien ese día no le toca descanso, asueto ni medio asueto. */
export const horasCortasDe = (
  { jornada, descanso }: Pick<PersonaDelDia, 'jornada' | 'descanso'>,
  horas: number | null,
): number | null => (horas !== null && jornada > horas && descanso === 'no' ? horas : null);

/** Quien hizo el día entero queda como «jornada normal»; a quien le faltó parte no se le puede decir eso. */
export function conCausaDelDiaCorto(persona: PersonaDelDia, trabajada: number): PersonaDelDia {
  if (!persona.horasCortas) return persona;
  const deEseDia: CausaDelDiaIncompleto | null = persona.causa === 'horario_normal' ? null : persona.causa;
  return { ...persona, causa: trabajada >= DIA_ENTERO ? 'horario_normal' : deEseDia };
}

/** La proporción contra la jornada, a cuatro decimales; nula si no se le aplicó el día corto. */
export const parteDeLaJornada = (persona: PersonaDelDia): number | null =>
  persona.horasCortas ? Math.round((persona.horasCortas * DIA_ENTERO) / persona.jornada) : null;

/**
 * Por hora, las horas pagan `parte × proporción` del día ordinario y lo que falta para la parte nace aparte, a su precio.
 * Con «solo el mínimo» no nace nada: las horas garantizan su parte.
 */
function completarLaLabor({ persona, partes }: PersonaPartida, novedades: NovedadDelPlan[], renglon: number): void {
  const parte = partes.partes[renglon]!;
  const anotadas = novedades.find((n) => n.clase === 'horas_ordinarias' && n.renglon === renglon);
  if (persona.porHoraSoloMinimo) {
    if (anotadas) anotadas.parteGarantizada ??= parte;
    return;
  }
  const deLaJornada = Math.round((parte * jornadaDelDia(persona)) / persona.jornada);
  if (anotadas) anotadas.parteDelDia = deLaJornada;
  const complemento = loQueFalta(persona, { renglon, falta: parte - deLaJornada });
  if (complemento) novedades.push(complemento);
}

/** `cuales` limita a esas posiciones (las labores a las que les acaba de llegar el precio). */
export function completarElDiaCorto(
  partida: PersonaPartida,
  novedades: NovedadDelPlan[],
  cuales?: ReadonlySet<number>,
): void {
  const { persona, partes } = partida;
  if (!persona.horasCortas || conSueldo(persona) || partes.trabajada === 0) return;
  persona.renglones.forEach((r, i) => {
    if (r.forma !== 'hora' || r.seSumaAlDia || cuales?.has(i) === false) return;
    completarLaLabor(partida, novedades, i);
  });
}
