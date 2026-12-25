import type { FormaDeDescuento } from '../../servicios/descuentos.tipos';

/**
 * Aparte y sin importaciones de valores: las autorizaciones de embargos lo usan al cargarse y, tomado de los textos de
 * descuentos, cerraba un ciclo que dejaba sin abrir la pantalla de descuentos.
 */
export const NOMBRES_DE_FORMA: Record<FormaDeDescuento, string> = {
  cuota: 'Cuota fija en cada planilla',
  porcentaje: 'Porcentaje de la base embargable',
  monto_mensual: 'Tope por mes calendario',
  vale_del_periodo: 'Vale del período',
};
