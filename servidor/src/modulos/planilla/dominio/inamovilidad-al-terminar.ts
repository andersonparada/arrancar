import type { CausaDeFin } from './datos-de-relacion.js';

/** Qué hace la terminación ante una persona con protección registrada y sin autorización judicial. */
export type ReaccionAnteLaProteccion = 'rechazar' | 'avisar';

/** Lo que la empresa configuró para terminar a personas con protección registrada (`planilla.terminacion.*`). */
export interface ReglasDeTerminacion {
  inamovilidadSinAutorizacion: ReaccionAnteLaProteccion;
  inamovilidadFinDePlazo: ReaccionAnteLaProteccion;
  exigirConstanciaDeRenuncia: boolean;
}

/** Lo que decide la regla: pasa sin más, pasa con un aviso genérico, o se rechaza con un error genérico. */
export type VeredictoDeInamovilidad = 'libre' | 'avisar' | 'rechazar';

const CAUSAS_DE_RENUNCIA: readonly CausaDeFin[] = ['renuncia', 'mutuo_acuerdo'];

/** La renuncia y el mutuo acuerdo piden la casilla de que constan por escrito y son voluntarios, tenga o no protección. */
export function pideConstanciaDeRenuncia(causa: CausaDeFin, reglas: ReglasDeTerminacion): boolean {
  return reglas.exigirConstanciaDeRenuncia && CAUSAS_DE_RENUNCIA.includes(causa);
}

/**
 * Qué pasa al terminar a quien tiene una protección registrada en la fecha de fin (CT arts. 151 c y 153). Con
 * autorización judicial, o con fallecimiento, renuncia o mutuo acuerdo, pasa; el fin de plazo y los demás despidos
 * siguen la configuración. Nunca dice la causa: el veredicto es el mismo para quien no puede ver el dato.
 */
export function veredictoDeInamovilidad(
  datos: { causa: CausaDeFin; protegida: boolean; autorizada: boolean },
  reglas: ReglasDeTerminacion,
): VeredictoDeInamovilidad {
  const { causa, protegida, autorizada } = datos;
  if (!protegida || autorizada || causa === 'fallecimiento' || CAUSAS_DE_RENUNCIA.includes(causa)) return 'libre';
  return causa === 'fin_de_plazo_u_obra' ? reglas.inamovilidadFinDePlazo : reglas.inamovilidadSinAutorizacion;
}
