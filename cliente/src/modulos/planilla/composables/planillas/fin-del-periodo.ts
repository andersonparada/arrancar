import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';

const MILISEGUNDOS_POR_DIA = 86_400_000;

const aDias = (fecha: string): number => Date.parse(`${fecha}T00:00:00Z`) / MILISEGUNDOS_POR_DIA;
const deDias = (dias: number): string => new Date(dias * MILISEGUNDOS_POR_DIA).toISOString().slice(0, 10);

const finDeMes = (fecha: string): string => {
  const [anio = 0, mes = 1] = fecha.split('-').map(Number);
  return deDias(Date.UTC(anio, mes, 1) / MILISEGUNDOS_POR_DIA - 1);
};

/** Las semanas y las catorcenas parten de la fecha ancla del grupo. */
function finDeLargoFijo(fecha: string, fechaAncla: string, largo: number): string {
  const inicio = aDias(fechaAncla) + Math.floor((aDias(fecha) - aDias(fechaAncla)) / largo) * largo;
  return deDias(inicio + largo - 1);
}

/** El último día del período del grupo que contiene la fecha; el servidor revisa igual que sea un período completo. */
export function finDelPeriodo(
  { periodicidad, fechaAncla }: Pick<GrupoDePago, 'periodicidad' | 'fechaAncla'>,
  desde: string,
): string {
  switch (periodicidad) {
    case 'semanal':
      return finDeLargoFijo(desde, fechaAncla, 7);
    case 'catorcenal':
      return finDeLargoFijo(desde, fechaAncla, 14);
    case 'quincenal':
      return Number(desde.slice(8, 10)) <= 15 ? `${desde.slice(0, 8)}15` : finDeMes(desde);
    case 'mensual':
      return finDeMes(desde);
  }
}
