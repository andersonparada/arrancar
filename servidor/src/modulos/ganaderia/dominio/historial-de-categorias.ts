/** Por qué cambió la categoría o el propósito del animal (`docs/modulos/diseno-ganaderia.md` §5.8). */
export const MOTIVOS_DE_CATEGORIA = [
  'alta',
  'destete',
  'castracion',
  'primer_parto',
  'edad',
  'descarte',
  'manual',
] as const;
export type MotivoDeCategoria = (typeof MOTIVOS_DE_CATEGORIA)[number];

/** Los motivos que el usuario elige al reclasificar; `alta` es solo la primera categoría de cada animal. */
export const MOTIVOS_ELEGIBLES_DE_CATEGORIA = [
  'destete',
  'castracion',
  'primer_parto',
  'edad',
  'descarte',
  'manual',
] as const satisfies readonly MotivoDeCategoria[];
