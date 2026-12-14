/** El largo que admite un motivo escrito al aprobar, ajustar o anular (10 a 300 caracteres). */
export const LARGO_DEL_MOTIVO = { minimo: 10, maximo: 300 } as const;

/** El motivo sin espacios sobrantes, o `null` si no cumple el largo. */
export function motivoValido(motivo: string | null | undefined): string | null {
  const limpio = motivo?.trim() ?? '';
  return limpio.length >= LARGO_DEL_MOTIVO.minimo && limpio.length <= LARGO_DEL_MOTIVO.maximo ? limpio : null;
}
