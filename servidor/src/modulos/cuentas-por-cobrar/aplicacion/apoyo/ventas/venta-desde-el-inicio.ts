import type { VentaQueSeRegistra } from '../../../dominio/fecha-de-inicio.js';
import type { SolicitudDeVenta } from '../../dto/venta.dto.js';

/**
 * Lo que la venta pedida mueve para la fecha de inicio (VCJ-8, punto 27); nada si es un pedido sin anticipo, que no
 * recibe dinero y todavía no es venta.
 */
export function claseParaElInicio({ entrega, condicion, pagos }: SolicitudDeVenta): VentaQueSeRegistra['clase'] | null {
  if (entrega === 'pendiente') return pagos.length > 0 ? 'anticipo' : null;
  return (condicion ?? 'contado') === 'contado' ? 'de_contado' : 'al_fiado';
}
