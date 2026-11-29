import type { RangoPorRevisar } from '../../servicios/diferencial.api';

/** El rango de fechas (`AAAA-MM-DD`, ambas incluidas) de la lista por revisar. */
export interface FiltrosPorRevisar {
  desde: string;
  hasta: string;
}

/** Días entre la fecha inicial y la final que acepta el servidor (menos de un año). */
export const MAXIMO_DE_DIAS = 365;
const DIAS_POR_OMISION = 90;
const MS_POR_DIA = 86_400_000;
const dosDigitos = (numero: number): string => String(numero).padStart(2, '0');
const aTexto = (fecha: Date): string =>
  `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`;

/** Al abrir: los últimos 90 días hasta hoy. */
export function filtrosPorOmision(hoy: Date = new Date()): FiltrosPorRevisar {
  const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - DIAS_POR_OMISION);
  return { desde: aTexto(inicio), hasta: aTexto(hoy) };
}

/** Qué corregir si el rango no sirve (con mensaje que dice cómo); si sirve, `undefined`. */
export function errorDelRango({ desde, hasta }: FiltrosPorRevisar): string | undefined {
  if (!desde || !hasta) return 'Escriba la fecha inicial y la final.';
  if (desde > hasta) return 'La fecha inicial no puede ser posterior a la final.';
  const dias = Math.round((Date.parse(hasta) - Date.parse(desde)) / MS_POR_DIA);
  return dias > MAXIMO_DE_DIAS ? 'El rango no puede pasar de un año. Acórtelo o haga dos consultas.' : undefined;
}

export const rangoDeLaConsulta = ({ desde, hasta }: FiltrosPorRevisar): RangoPorRevisar => ({ desde, hasta });
