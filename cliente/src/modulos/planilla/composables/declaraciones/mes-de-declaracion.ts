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

/** El mes que escribe el campo de mes (`2026-03`) como el primer día que pide el servidor; vacío si no es un mes. */
export function mesDesdeLaEntrada(entrada: string): string {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(entrada) ? `${entrada}-01` : '';
}

/** Lo que el campo de mes muestra de un primer día (`2026-03-01` da `2026-03`). */
export const entradaDelMes = (mes: string): string => mes.slice(0, 7);

/** El mes anterior a una fecha, que es el que se declara y se paga: `2026-03-15` da `2026-02-01`. */
export function mesAnteriorA(hoy: string): string {
  const anio = Number(hoy.slice(0, 4));
  const mes = Number(hoy.slice(5, 7));
  const [anioAnterior, mesAnterior] = mes === 1 ? [anio - 1, 12] : [anio, mes - 1];
  return `${anioAnterior}-${String(mesAnterior).padStart(2, '0')}-01`;
}

/** «febrero de 2026» para un primer día de mes. */
export function nombreDelMes(mes: string): string {
  const numero = Number(mes.slice(5, 7));
  return `${MESES[numero - 1] ?? ''} de ${mes.slice(0, 4)}`;
}
