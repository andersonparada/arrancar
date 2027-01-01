const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** `2026-10-01` → `octubre`. */
export const mesEnPalabras = (fecha: string): string => MESES[Number(fecha.slice(5, 7)) - 1] ?? fecha.slice(5, 7);

/** `2026-02-10` → `10 de febrero`. */
export const fechaEnPalabras = (fecha: string): string => `${Number(fecha.slice(8, 10))} de ${mesEnPalabras(fecha)}`;
