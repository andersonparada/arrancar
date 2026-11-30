/*
 * Las fechas de los estados financieros viajan como `AAAA-MM-DD`; el ejercicio es el año calendario (los períodos del
 * módulo son 1 a 12 más el 13 de cierre).
 */

const dosDigitos = (numero: number) => String(numero).padStart(2, '0');

/** El último día de un mes (`mes` de 1 a 12). */
export function ultimoDiaDelMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

export const ejercicioDe = (fecha: string): number => Number(fecha.slice(0, 4));

export const primerDiaDelEjercicio = (ejercicio: number): string => `${ejercicio}-01-01`;

export const ultimoDiaDelEjercicio = (ejercicio: number): string => `${ejercicio}-12-31`;

/** El día anterior a una fecha. */
export function diaAnterior(fecha: string): string {
  const instante = new Date(`${fecha}T00:00:00Z`);
  instante.setUTCDate(instante.getUTCDate() - 1);
  return instante.toISOString().slice(0, 10);
}

/**
 * La misma fecha un año antes, para el comparativo: el 29 de febrero pasa al 28 y el último día de un mes sigue siendo
 * el último día de ese mes.
 */
export function mismaFechaDelAnioAnterior(fecha: string): string {
  const anio = Number(fecha.slice(0, 4)) - 1;
  const mes = Number(fecha.slice(5, 7));
  const dia = Number(fecha.slice(8, 10));
  const esElUltimo = dia === ultimoDiaDelMes(anio + 1, mes);
  const ultimo = ultimoDiaDelMes(anio, mes);
  return `${anio}-${dosDigitos(mes)}-${dosDigitos(esElUltimo ? ultimo : Math.min(dia, ultimo))}`;
}
