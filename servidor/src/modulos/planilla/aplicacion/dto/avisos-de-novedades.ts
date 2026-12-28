import type { VistaDeMontos } from './planilla.dto.js';

/** Los avisos que salen de las novedades de la persona (una ausencia es un dato suyo): solo para quien las ve. */
const AVISOS_DE_NOVEDADES: ReadonlySet<string> = new Set(['permiso_sin_goce_en_el_periodo']);

export const avisosParaQuienVeNovedades = <A extends { codigo: string }>(
  avisos: readonly A[],
  { verNovedades }: Pick<VistaDeMontos, 'verNovedades'>,
): A[] => (verNovedades === true ? [...avisos] : avisos.filter(({ codigo }) => !AVISOS_DE_NOVEDADES.has(codigo)));
