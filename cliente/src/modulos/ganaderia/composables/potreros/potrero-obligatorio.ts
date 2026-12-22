import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';

export const MENSAJE_DE_POTRERO = 'Elija el potrero: la empresa lo pide en cada alta y traslado.';

/** Lo que falta si la empresa pide potrero y no se eligió; `undefined` si está bien. */
export const errorDePotrero = (obligatorio: boolean, parcelaId: string | null): string | undefined =>
  obligatorio && !parcelaId ? MENSAJE_DE_POTRERO : undefined;

/** Con potrero obligatorio la opción vacía no es «Sin potrero» sino la invitación a elegir. */
export const opcionesSegunObligatorio = (
  opciones: readonly OpcionDeRegistro[],
  obligatorio: boolean,
): OpcionDeRegistro[] =>
  opciones.map((opcion) =>
    obligatorio && opcion.valor === null ? { ...opcion, texto: 'Elija un potrero' } : { ...opcion },
  );

/** Cómo salir del paso cuando se pide potrero y la finca elegida no tiene ninguno. */
export function ayudaDelPotrero(
  obligatorio: boolean,
  hayFinca: boolean,
  opciones: readonly OpcionDeRegistro[],
): string | undefined {
  const sinPotreros = !opciones.some((opcion) => opcion.valor !== null);
  return obligatorio && hayFinca && sinPotreros
    ? 'Esta finca no tiene potreros: créelos en Potreros antes de registrar.'
    : undefined;
}
