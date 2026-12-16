import type { CausaDeFin } from './datos-de-relacion.js';

/** Qué hace la terminación ante una persona con protección registrada y sin autorización judicial. */
export type ReaccionAnteLaProteccion = 'rechazar' | 'avisar';

/** Lo que la empresa configuró para terminar a personas con protección registrada (`planilla.terminacion.*`). */
export interface ReglasDeTerminacion {
  inamovilidadSinAutorizacion: ReaccionAnteLaProteccion;
  inamovilidadFinDePlazo: ReaccionAnteLaProteccion;
  exigirConstanciaDeRenuncia: boolean;
  /** Si toda renuncia y todo mutuo acuerdo exigen la ratificación ante la Inspección General de Trabajo (fecha y acta). */
  exigirRatificacionDeRenuncia: boolean;
}

/**
 * Lo que decide la regla: pasa sin más, pasa con un aviso genérico, se rechaza con un error genérico o se rechaza porque la
 * fecha de fin es anterior a la autorización judicial que ya quedó firme.
 */
export type VeredictoDeInamovilidad = 'libre' | 'avisar' | 'rechazar' | 'anterior_a_la_autorizacion';

const CAUSAS_DE_RENUNCIA: readonly CausaDeFin[] = ['renuncia', 'mutuo_acuerdo'];

/** La renuncia y el mutuo acuerdo piden la casilla de que constan por escrito y son voluntarios, tenga o no protección. */
export function pideConstanciaDeRenuncia(causa: CausaDeFin, reglas: ReglasDeTerminacion): boolean {
  return reglas.exigirConstanciaDeRenuncia && CAUSAS_DE_RENUNCIA.includes(causa);
}

/** Toda renuncia y todo mutuo acuerdo piden la ratificación (fecha y acta) si la empresa la exige; a todas las personas. */
export function pideRatificacionDeRenuncia(causa: CausaDeFin, reglas: ReglasDeTerminacion): boolean {
  return reglas.exigirRatificacionDeRenuncia && CAUSAS_DE_RENUNCIA.includes(causa);
}

/**
 * Qué pasa al terminar a quien tiene una protección registrada en la fecha de fin (CT arts. 151 c y 153). Con fallecimiento,
 * renuncia o mutuo acuerdo pasa. Con autorización judicial pasa **solo el despido justificado**, y la fecha de fin no puede
 * ser anterior a la fecha en que la autorización quedó firme; el despido injustificado, `otra` y el fin de plazo siguen la
 * configuración. Nunca dice la causa: el veredicto es el mismo para quien no puede ver el dato.
 */
export function veredictoDeInamovilidad(
  datos: { causa: CausaDeFin; protegida: boolean; autorizada: boolean; autorizacionPosterior?: boolean },
  reglas: ReglasDeTerminacion,
): VeredictoDeInamovilidad {
  const { causa, protegida, autorizada } = datos;
  if (!protegida || causa === 'fallecimiento' || CAUSAS_DE_RENUNCIA.includes(causa)) return 'libre';
  if (autorizada && causa === 'despido_justificado') {
    return datos.autorizacionPosterior === true ? 'anterior_a_la_autorizacion' : 'libre';
  }
  return causa === 'fin_de_plazo_u_obra' ? reglas.inamovilidadFinDePlazo : reglas.inamovilidadSinAutorizacion;
}
