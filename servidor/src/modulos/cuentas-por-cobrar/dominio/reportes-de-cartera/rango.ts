import { sumarMeses } from '../vencimiento.js';
import { RangoDeCarteraInvalido, RangoDeCarteraMuyLargo, ReporteDeCarteraConDemasiadasLineas } from './errores.js';

export const MAXIMO_DE_MESES_DEL_REPORTE = 24;
/** La pantalla muestra hasta este número de líneas; Excel no tiene tope. */
export const MAXIMO_DE_LINEAS_EN_PANTALLA = 2000;

export interface Rango {
  desde: string;
  hasta: string;
}

/** El rango pedido con sus omisiones (el mes de `hasta`, hoy), validado. @throws RangoDeCarteraInvalido, RangoDeCarteraMuyLargo */
export function rangoDelReporte(
  pedido: { desde?: string | undefined; hasta?: string | undefined },
  hoy: string,
): Rango {
  const hasta = pedido.hasta ?? hoy;
  const desde = pedido.desde ?? `${hasta.slice(0, 8)}01`;
  if (desde > hasta) throw new RangoDeCarteraInvalido();
  if (sumarMeses(desde, MAXIMO_DE_MESES_DEL_REPORTE) <= hasta) {
    throw new RangoDeCarteraMuyLargo(MAXIMO_DE_MESES_DEL_REPORTE);
  }
  return { desde, hasta };
}

/** @throws ReporteDeCarteraConDemasiadasLineas si la pantalla no puede mostrarlas todas. */
export function exigirQueQuepaEnPantalla(lineas: number, sinTope: boolean): void {
  if (!sinTope && lineas > MAXIMO_DE_LINEAS_EN_PANTALLA) {
    throw new ReporteDeCarteraConDemasiadasLineas(lineas, MAXIMO_DE_LINEAS_EN_PANTALLA);
  }
}
