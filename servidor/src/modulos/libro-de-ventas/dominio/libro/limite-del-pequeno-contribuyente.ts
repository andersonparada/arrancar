/** Lo que el límite anual pide al llegar al 80 % y al 100 % (§7.6). */
export const AVISO_DEL_80_DEL_LIMITE =
  'Las ventas del año ya pasaron del 80 % del límite del pequeño contribuyente: revise con su contador antes de superarlo.';
export const AVISO_DEL_100_DEL_LIMITE =
  'Las ventas del año ya pasaron del límite del pequeño contribuyente: debe pasar al régimen general del IVA. Revise con su contador.';

/** El límite de un año: el de ese año, o el último año anterior que tenga uno. Quetzales a centavos. */
export function limiteDelAnio(limites: Readonly<Record<string, number>>, anio: number): number | null {
  const anios = Object.keys(limites)
    .map(Number)
    .filter((valor) => valor <= anio)
    .sort((a, b) => b - a);
  const elegido = anios[0];
  return elegido === undefined ? null : Math.round(limites[String(elegido)]! * 100);
}

/** El aviso que toca según lo vendido en el año hasta el período; ninguno si no llega al 80 %. */
export function avisoDelLimiteAnual(ventasDelAnio: number, limite: number | null): string | null {
  if (limite === null || limite <= 0) return null;
  if (ventasDelAnio > limite) return AVISO_DEL_100_DEL_LIMITE;
  return ventasDelAnio * 100 > limite * 80 ? AVISO_DEL_80_DEL_LIMITE : null;
}
