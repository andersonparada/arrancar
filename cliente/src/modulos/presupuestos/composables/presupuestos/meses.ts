import { formatearMes } from '@/modulos/core/utilidades/formato';

/** Meses como `AAAA-MM-01`, igual que en el servidor. */
const posicion = (fecha: string) => Number(fecha.slice(0, 4)) * 12 + Number(fecha.slice(5, 7)) - 1;

export function sumarMeses(fecha: string, cuantos: number): string {
  const total = posicion(fecha) + cuantos;
  const mes = String((total % 12) + 1).padStart(2, '0');
  return `${Math.floor(total / 12)}-${mes}-01`;
}

export const mesesDe = (mesInicial: string, cuantos: number): string[] =>
  Array.from({ length: cuantos }, (_, indice) => sumarMeses(mesInicial, indice));

/** «ene 27», para el encabezado de una columna angosta. */
export function mesCorto(fecha: string): string {
  const [nombre = '', anio = ''] = formatearMes(fecha).split(' ');
  return `${nombre.slice(0, 3)} ${anio.slice(2)}`;
}

export const rangoDeMeses = (mesInicial: string, meses: number): string =>
  meses === 1
    ? formatearMes(mesInicial)
    : `${formatearMes(mesInicial)} a ${formatearMes(sumarMeses(mesInicial, meses - 1))}`;

/** El primer día del mes siguiente al de `hoy`: donde suele empezar un presupuesto nuevo. */
export const mesSiguiente = (hoy: Date): string =>
  sumarMeses(`${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-01`, 1);

export const opcionesDeMeses = (meses: readonly string[]) =>
  meses.map((mes) => ({ valor: mes, texto: formatearMes(mes) }));
