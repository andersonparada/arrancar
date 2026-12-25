import { comoNumero } from './numeros-del-dia';
import { presentes, tarjetasDe, type DiaEnEdicion, type PersonaDelDiaEnEdicion } from './edicion-del-dia';
import type { FormaDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';

export type Formas = ReadonlyMap<string, FormaDeLaPantalla>;

export const porId = (formas: readonly FormaDeLaPantalla[]): Formas =>
  new Map(formas.map((forma) => [forma.formaDeLaborId, forma]));

/** Las labores que ocupan parte del día de la persona (las que «se suman al día» no). */
const queOcupan = (dia: DiaEnEdicion, ref: string, formas: Formas) =>
  tarjetasDe(dia, ref).filter((t) => !formas.get(t.formaDeLaborId)?.seSumaAlDia);

/** ¿Alguna de sus labores se paga por hora? Entonces el total de horas se escribe ahí y no hay «horas de más». */
export const vaPorHora = (dia: DiaEnEdicion, ref: string, formas: Formas): boolean =>
  tarjetasDe(dia, ref).some((t) => formas.get(t.formaDeLaborId)?.forma === 'hora');

/** Las horas escritas en sus labores por hora, o nulo si no todo lo suyo va por hora. */
function horasEscritas(dia: DiaEnEdicion, ref: string, formas: Formas): number | null {
  const suyas = queOcupan(dia, ref, formas);
  if (!suyas.length || suyas.some((t) => formas.get(t.formaDeLaborId)?.forma !== 'hora')) return null;
  return suyas.reduce((total, t) => total + (comoNumero(t.renglones.find((r) => r.ref === ref)!.horas) ?? 0), 0);
}

/** A un presente le falta parte del día: se marcó medio o «unas horas», o las de sus labores no llegan a la jornada (§6.4). */
export function estaIncompleto(dia: DiaEnEdicion, persona: PersonaDelDiaEnEdicion, formas: Formas): boolean {
  if (persona.situacion !== 'presente') return false;
  if (persona.medioDia || persona.unasHoras !== null) return true;
  const horas = horasEscritas(dia, persona.ref, formas);
  return horas !== null && horas > 0 && horas < persona.horasDeJornada;
}

/** En su descanso o asueto no se pregunta por qué fue medio día: es «así se acordó», salvo que se diga otra cosa. */
export const causaDe = (dia: DiaEnEdicion, persona: PersonaDelDiaEnEdicion) =>
  persona.causa ?? (persona.descanso ? 'acordado' : dia.causaComun);

/** La pregunta del porqué: «medio día», salvo que alguien haya venido unas horas. */
export const preguntaDeLaCausa = (dia: DiaEnEdicion): string =>
  presentes(dia).some((p) => p.unasHoras !== null) ? '¿Por qué no fue el día entero?' : '¿Por qué fue medio día?';

/** ¿Hay alguien incompleto a quien haya que preguntarle el porqué para todos? */
export const hayQuePreguntarLaCausa = (dia: DiaEnEdicion, formas: Formas): boolean =>
  presentes(dia).some((p) => !p.descanso && estaIncompleto(dia, p, formas));

export const hayIncompletos = (dia: DiaEnEdicion, formas: Formas): boolean =>
  presentes(dia).some((p) => estaIncompleto(dia, p, formas));

export const sinCausa = (dia: DiaEnEdicion, formas: Formas): PersonaDelDiaEnEdicion[] =>
  presentes(dia).filter((p) => estaIncompleto(dia, p, formas) && causaDe(dia, p) === null);
