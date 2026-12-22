import type { AlcanceDeConteo } from '../../servicios/conteos.api';

/** El nombre fijo del corte del ganado que no está en ningún potrero. */
export const NOMBRE_SIN_POTRERO = 'Sin potrero';

export const NOMBRES_DE_ALCANCE: Record<AlcanceDeConteo, string> = {
  finca: 'Por finca',
  potrero: 'Por potrero',
};

export const OPCIONES_DE_ALCANCE: { valor: AlcanceDeConteo; texto: string }[] = [
  { valor: 'finca', texto: 'Por finca: la finca entera' },
  { valor: 'potrero', texto: 'Por potrero: potrero por potrero' },
];

export const alcanceDe = (porPotrero: boolean): AlcanceDeConteo => (porPotrero ? 'potrero' : 'finca');

/** El valor configurado por la empresa; cualquier otra cosa es «por finca». */
export const alcanceValido = (valor: unknown): AlcanceDeConteo => alcanceDe(valor === 'potrero');

/** Cómo se llama el potrero de un corte; `null` en un conteo por finca, que no separa potreros. */
export function potreroDelCorte(
  alcance: AlcanceDeConteo,
  corte: { parcelaId: string | null; parcelaNombre?: string | null },
): string | null {
  if (alcance === 'finca') return null;
  return corte.parcelaId === null ? NOMBRE_SIN_POTRERO : (corte.parcelaNombre ?? 'Potrero');
}
