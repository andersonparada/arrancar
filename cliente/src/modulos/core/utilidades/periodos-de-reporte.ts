/** El período de un reporte, con sus fechas como `AAAA-MM-DD`. */
export interface Periodo {
  desde: string;
  hasta: string;
}

const dosCifras = (n: number): string => String(n).padStart(2, '0');

/** `AAAA-MM-DD` con los números de la fecha local (no la de UTC, que de noche ya es el día siguiente). */
export const aFechaIso = (fecha: Date): string =>
  `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())}`;

/** Lo mismo que hace el servidor sin fechas: del 1 de enero de este año a hoy. */
export const periodoPorOmision = (hoy: Date): Periodo => ({
  desde: `${hoy.getFullYear()}-01-01`,
  hasta: aFechaIso(hoy),
});

export interface AtajoDePeriodo {
  clave: string;
  texto: string;
  periodo: Periodo;
}

/** Los períodos que más se piden, para no escribir fechas: el mes y el año de hoy, y los anteriores. */
export function atajosDePeriodo(hoy: Date): AtajoDePeriodo[] {
  const anio = hoy.getFullYear();
  const mes = hoy.getMonth();
  const mesPasado = { desde: new Date(anio, mes - 1, 1), hasta: new Date(anio, mes, 0) };
  return [
    {
      clave: 'este-mes',
      texto: 'Este mes',
      periodo: { desde: aFechaIso(new Date(anio, mes, 1)), hasta: aFechaIso(hoy) },
    },
    {
      clave: 'mes-pasado',
      texto: 'Mes pasado',
      periodo: { desde: aFechaIso(mesPasado.desde), hasta: aFechaIso(mesPasado.hasta) },
    },
    { clave: 'este-anio', texto: 'Este año', periodo: periodoPorOmision(hoy) },
    { clave: 'anio-pasado', texto: 'Año pasado', periodo: { desde: `${anio - 1}-01-01`, hasta: `${anio - 1}-12-31` } },
  ];
}

/** Lo que el formulario puede revisar solo: que estén las dos fechas y que no vayan al revés. El máximo lo dice el servidor. */
export function errorDelPeriodo(periodo: Periodo): string | null {
  if (!periodo.desde || !periodo.hasta) return 'Escriba las dos fechas del período: desde y hasta.';
  if (periodo.desde > periodo.hasta) return 'La fecha «Desde» no puede ser posterior a «Hasta»: cambie una de las dos.';
  return null;
}
