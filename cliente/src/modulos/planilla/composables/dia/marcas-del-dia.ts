import type * as api from '../../servicios/dias-de-cuadrilla.tipos';
import type { DiaEnEdicion, PersonaDelDiaEnEdicion, TarjetaEnEdicion } from './tipos-del-dia';

/** Quién vino y cómo: cambian el día en su sitio. Se importan por `edicion-del-dia`. */

/** Al cambiar en cuántas labores está alguien, lo que se había partido a mano deja de valer. */
export function olvidarPartes(dia: DiaEnEdicion, refs: readonly string[]): void {
  for (const renglon of dia.tarjetas.flatMap((t) => t.renglones)) {
    if (refs.includes(renglon.ref)) renglon.parte = null;
  }
}

/** Con «Total del grupo», las cantidades de cada quien salen del reparto: si cambia el total o la gente, ya no valen. */
export function vaciarReparto(tarjeta: TarjetaEnEdicion): void {
  if (tarjeta.modo !== 'total_del_grupo') return;
  for (const renglon of tarjeta.renglones) renglon.cantidad = '';
}

export const presentes = (dia: DiaEnEdicion): PersonaDelDiaEnEdicion[] =>
  dia.personas.filter((p) => p.situacion === 'presente');

export const tarjetasDe = (dia: DiaEnEdicion, ref: string): TarjetaEnEdicion[] =>
  dia.tarjetas.filter((t) => t.renglones.some((r) => r.ref === ref));

/** Lo que se escribe (o se quita) en las horas de más vale desde ahora: se olvida lo escrito antes. */
export function escribirHorasExtra(persona: PersonaDelDiaEnEdicion, horas: string): void {
  persona.horasExtra = horas;
  delete persona.extraEscrita;
}

/** Quien deja de estar presente sale de las labores y pierde lo que solo aplica a quien vino. */
export function marcar(dia: DiaEnEdicion, persona: PersonaDelDiaEnEdicion, situacion: api.SituacionDelDia): void {
  if (persona.candado !== null) return;
  persona.situacion = situacion;
  if (situacion === 'presente') return;
  persona.medioDia = false;
  persona.unasHoras = null;
  persona.causa = null;
  escribirHorasExtra(persona, '');
  for (const tarjeta of tarjetasDe(dia, persona.ref)) {
    tarjeta.renglones = tarjeta.renglones.filter((r) => r.ref !== persona.ref);
    vaciarReparto(tarjeta);
  }
}

/** «No estaba ese día»: queda sin marcar y no viaja; al corregir, con eso sale del día. */
export function sacarDelDia(dia: DiaEnEdicion, persona: PersonaDelDiaEnEdicion): void {
  if (persona.candado !== null) return;
  marcar(dia, persona, 'falto');
  olvidarPartes(dia, [persona.ref]);
  persona.situacion = null;
}

export function ponerMedioDia(dia: DiaEnEdicion, persona: PersonaDelDiaEnEdicion, medioDia: boolean): void {
  if (persona.candado !== null) return;
  marcar(dia, persona, 'presente');
  olvidarPartes(dia, [persona.ref]);
  persona.medioDia = medioDia;
  persona.unasHoras = null;
  if (!medioDia) persona.causa = null;
}

/** «Vino unas horas»: quita el medio día y las horas de más; la cifra se escribe después. */
export function ponerUnasHoras(dia: DiaEnEdicion, persona: PersonaDelDiaEnEdicion): void {
  if (persona.candado !== null || persona.unasHoras !== null) return;
  marcar(dia, persona, 'presente');
  olvidarPartes(dia, [persona.ref]);
  persona.medioDia = false;
  escribirHorasExtra(persona, '');
  persona.unasHoras = '';
}

export function escribirUnasHoras(dia: DiaEnEdicion, persona: PersonaDelDiaEnEdicion, horas: string): void {
  olvidarPartes(dia, [persona.ref]);
  persona.unasHoras = horas;
}

/** Todos los presentes van de medio día: la siguiente pulsación los devuelve al día entero. */
export const todosDeMedioDia = (dia: DiaEnEdicion): boolean => {
  const vinieron = presentes(dia).filter((p) => p.candado === null);
  return vinieron.length > 0 && vinieron.every((p) => p.medioDia);
};

export function alternarMedioDiaParaTodos(dia: DiaEnEdicion): void {
  const medioDia = !todosDeMedioDia(dia);
  for (const persona of presentes(dia)) ponerMedioDia(dia, persona, medioDia);
}
