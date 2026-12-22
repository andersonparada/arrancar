/** Lo que se mira de una línea de ajuste para saber si un faltante tiene soporte. */
export interface LineaConSoporte {
  /** Con signo: negativa es faltante. */
  cantidad: bigint;
  soporteNumero: string | null;
  soporteArchivoId: string | null;
}

/**
 * Un faltante tiene soporte con el número del acta o la denuncia y su archivo. Un sobrante o un error de registro no lo
 * piden: `null`.
 */
export function conSoporteDeLaLinea({ cantidad, soporteNumero, soporteArchivoId }: LineaConSoporte): boolean | null {
  if (cantidad >= 0n) return null;
  return Boolean(soporteNumero && soporteArchivoId);
}
