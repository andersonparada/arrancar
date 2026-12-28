/** Lo que se dice al anular el traslado de un lote que tiene o tenía instalación. */
export const REGRESA_SIN_INSTALACION = 'El lote regresa sin instalación: hay que elegirla de nuevo.';

/** El lote que se mueve, con la instalación donde está. */
export interface LoteConInstalacion {
  instalacionId?: string | null;
  instalacionNombre?: string | null;
}

/**
 * El aviso de que el lote deja su instalación al viajar completo a otra finca; vacío si no viaja (se mueve dentro de la
 * finca o se va solo una parte) o si no tiene.
 */
export function avisoDeInstalacionQueSeDeja(
  lote: LoteConInstalacion | undefined,
  { cruzaDeFinca, soloUnaParte }: { cruzaDeFinca: boolean; soloUnaParte: boolean },
): string {
  if (!lote?.instalacionId || !cruzaDeFinca || soloUnaParte) return '';
  const cual = lote.instalacionNombre ? ` «${lote.instalacionNombre}»` : '';
  return ` El lote deja su instalación${cual}.`;
}
