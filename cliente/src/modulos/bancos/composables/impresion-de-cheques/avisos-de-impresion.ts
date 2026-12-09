import type { VistaDeImpresion } from '../../servicios/tipos-de-impresion-de-cheques';

/**
 * Los avisos de la vista previa de impresión, ordenados por lo que el usuario debe hacer
 * (`docs/modulos/diseno-impresion-de-cheques.md` §13.6). El servidor manda el texto armado; el cliente solo decide
 * cuál va primero y a cuál le ofrece un camino («Hacer la prueba»). Ninguno bloquea.
 */
export type TipoDeAviso = 'sin-probar' | 'base' | 'otro';

export interface AvisoDeImpresion {
  texto: string;
  tipo: TipoDeAviso;
}

const SIN_PROBAR = [/prueba de alineación/i, /después de su prueba/i, /después de la prueba/i];
const DE_LA_BASE = [/^Hay una versión nueva de la base/, /^Soporte retiró esta base/];

/** De qué clase es un aviso, por lo que dice: la falta de prueba, la base de soporte o cualquier otro. */
export function tipoDeAviso(texto: string): TipoDeAviso {
  if (SIN_PROBAR.some((patron) => patron.test(texto))) return 'sin-probar';
  return DE_LA_BASE.some((patron) => patron.test(texto)) ? 'base' : 'otro';
}

const ORDEN: Record<TipoDeAviso, number> = { 'sin-probar': 0, base: 1, otro: 2 };

/** Los avisos sin repetir (los del lote y los de cada cheque); primero lo que falta probar, luego la base y el resto. */
export function avisosClasificados(vista: VistaDeImpresion): AvisoDeImpresion[] {
  const textos = [...new Set([...vista.avisos, ...vista.cheques.flatMap((cheque) => cheque.avisos)])];
  return textos
    .map((texto, posicion) => ({ texto, tipo: tipoDeAviso(texto), posicion }))
    .sort((a, b) => ORDEN[a.tipo] - ORDEN[b.tipo] || a.posicion - b.posicion)
    .map(({ texto, tipo }) => ({ texto, tipo }));
}

/** ¿Algún aviso dice que el formato no está probado? Entonces la vista ofrece ir a hacer la prueba. */
export const haySinProbar = (avisos: readonly AvisoDeImpresion[]): boolean =>
  avisos.some((aviso) => aviso.tipo === 'sin-probar');

/** La primera impresión de un lote con formato sin probar pide confirmar («Imprimir de todos modos»); no bloquea. */
export const hayQueConfirmarAntesDeImprimir = (
  avisos: readonly AvisoDeImpresion[],
  situacion: 'por-registrar' | 'registrada' | 'ya-impresa' | null,
): boolean => situacion === 'por-registrar' && haySinProbar(avisos);
