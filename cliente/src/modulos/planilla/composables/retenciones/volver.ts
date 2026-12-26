/** A dónde vuelve la ficha de una orden o de un pago: a la pantalla de la que se vino, si fue de este circuito. */
import type { RouteLocationRaw } from 'vue-router';

export interface Volver {
  texto: string;
  ruta: RouteLocationRaw;
}

const LO_RETENIDO: Volver = { texto: 'Volver a Lo retenido', ruta: { name: 'planilla.retenciones' } };
const DESCUENTOS: Volver = { texto: 'Volver a Descuentos', ruta: { name: 'planilla.descuentos' } };
const UNA_ORDEN = /^\/planilla\/descuentos\/[^/]+\/orden$/;

/** Desde una ficha de orden: a Lo retenido si se vino de ahí. */
export const volverDeLaOrden = (anterior: string | null): Volver =>
  anterior?.startsWith('/planilla/retenciones') ? LO_RETENIDO : DESCUENTOS;

/** Desde un pago: a la orden o a Lo retenido; quien no ve Descuentos nunca va ahí. */
export function volverDelPago(anterior: string | null, veDescuentos: boolean): Volver {
  if (anterior && UNA_ORDEN.test(anterior)) return { texto: 'Volver a la orden', ruta: anterior };
  return anterior?.startsWith('/planilla/descuentos') && veDescuentos ? DESCUENTOS : LO_RETENIDO;
}
