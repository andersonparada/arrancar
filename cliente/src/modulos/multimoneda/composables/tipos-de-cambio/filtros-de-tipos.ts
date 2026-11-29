import type { FiltroDeTiposDeCambio } from '../../servicios/tipos-de-cambio.api';

/** Lo que se elige en el reporte: moneda y rango de fechas (`AAAA-MM-DD`, ambas incluidas). */
export interface FiltrosDeTiposDeCambio {
  moneda: string;
  desde: string;
  hasta: string;
}

/** Días de diferencia más largos que acepta el servidor entre la fecha inicial y la final. */
export const MAXIMO_DE_DIAS_DEL_REPORTE = 365;

const MS_POR_DIA = 86_400_000;
const dosDigitos = (numero: number): string => String(numero).padStart(2, '0');
const aTexto = (fecha: Date): string =>
  `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`;

/** Al abrir: los últimos 30 días hasta hoy, de la moneda dada (que puede estar vacía hasta que cargue el catálogo). */
export function filtrosPorOmision(moneda = '', hoy: Date = new Date()): FiltrosDeTiposDeCambio {
  const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 30);
  return { moneda, desde: aTexto(inicio), hasta: aTexto(hoy) };
}

/** Qué corregir si el filtro no sirve (con mensaje que dice cómo); si sirve, `undefined`. */
export function errorDelFiltro({ moneda, desde, hasta }: FiltrosDeTiposDeCambio): string | undefined {
  if (!moneda) return 'Elige la moneda.';
  if (!desde || !hasta) return 'Escribe la fecha inicial y la final.';
  if (desde > hasta) return 'La fecha inicial no puede ser posterior a la final.';
  const dias = Math.round((Date.parse(hasta) - Date.parse(desde)) / MS_POR_DIA);
  if (dias > MAXIMO_DE_DIAS_DEL_REPORTE)
    return 'El rango no puede pasar de un año (366 días). Acórtalo o haz dos consultas.';
  return undefined;
}

export const filtroDeLaConsulta = ({ moneda, desde, hasta }: FiltrosDeTiposDeCambio): FiltroDeTiposDeCambio => ({
  moneda,
  desde,
  hasta,
});
