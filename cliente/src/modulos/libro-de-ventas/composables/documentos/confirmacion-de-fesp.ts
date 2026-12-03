import { MAXIMO_DEL_MOTIVO } from '../libro/datos-de-emisiones';

/** Código con el que el servidor pide confirmar la factura especial de una empresa persona jurídica (§25.24, I-16). */
export const CODIGO_FESP_A_PERSONA_JURIDICA = 'fesp_a_persona_juridica';

/** El servidor rechazó el registro porque falta la confirmación de la factura especial. */
export function pideConfirmarFesp(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'codigo' in error &&
    (error as { codigo: unknown }).codigo === CODIGO_FESP_A_PERSONA_JURIDICA
  );
}

/** Lo que escribió el usuario como motivo, sin espacios sobrantes; `null` si está vacío o pasa de 300 caracteres. */
export function motivoDeFesp(texto: string): string | null {
  const motivo = texto.trim();
  return motivo.length === 0 || motivo.length > MAXIMO_DEL_MOTIVO ? null : motivo;
}

/** El motivo a explicar al usuario si no sirve; `null` si sirve. */
export function errorDelMotivoDeFesp(texto: string): string | null {
  if (motivoDeFesp(texto)) return null;
  return `Escriba el motivo (de 1 a ${MAXIMO_DEL_MOTIVO} caracteres).`;
}
