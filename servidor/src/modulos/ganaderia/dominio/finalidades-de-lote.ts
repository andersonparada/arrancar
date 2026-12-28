/** Para qué se maneja un lote; en la fase 1 la lista es la misma para todas las especies (`diseno-ganaderia.md` §5.5). */
export const FINALIDADES_DE_LOTE = [
  'levante',
  'engorde',
  'cria',
  'ordeno',
  'postura',
  'reemplazo',
  'descarte',
  'otro',
] as const;
export type FinalidadDeLote = (typeof FINALIDADES_DE_LOTE)[number];

export const ESTADOS_DE_LOTE = ['abierto', 'cerrado'] as const;
export type EstadoDeLote = (typeof ESTADOS_DE_LOTE)[number];
