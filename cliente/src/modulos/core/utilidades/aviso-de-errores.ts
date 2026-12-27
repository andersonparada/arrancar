/** Cuántos mensajes que no se ven caben en el aviso antes de resumir el resto. */
const MENSAJES_EN_EL_AVISO = 2;

const REVISE = 'Revise los campos marcados.';

export interface SituacionDeErrores {
  mensajes: readonly string[];
  /** Si el mensaje ya está a la vista en la pantalla (bajo su campo o en otra parte). */
  seVe: (mensaje: string) => boolean;
  /** Los avisos de error que ya están abiertos. */
  avisados: readonly string[];
}

/**
 * El aviso que acompaña a los errores de un formulario; `null` si no hace falta repetirlo. Un error que no se ve en
 * ninguna parte se dice completo, porque si no el usuario no sabría por qué no se guardó.
 */
export function avisoDeErrores({ mensajes, seVe, avisados }: SituacionDeErrores): string | null {
  const distintos = [...new Set(mensajes.filter(Boolean))];
  const callados = distintos.filter((m) => !seVe(m) && !avisados.some((aviso) => aviso.includes(m)));
  if (!callados.length) return avisados.length || !distintos.length ? null : REVISE;
  const otros = callados.length - MENSAJES_EN_EL_AVISO;
  const dichos = callados.slice(0, MENSAJES_EN_EL_AVISO).join(' ');
  const resto = otros > 0 ? ` Y ${otros} más.` : '';
  const hayMarcados = callados.length < distintos.length && !avisados.length;
  return `${hayMarcados ? `${REVISE} ` : ''}${dichos}${resto}`;
}
