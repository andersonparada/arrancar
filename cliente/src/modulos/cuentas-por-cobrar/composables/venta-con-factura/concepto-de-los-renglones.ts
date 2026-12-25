import type { Catalogo } from '../existencias-del-mostrador';
import type { LineaEnFactura } from './edicion-de-factura';

/**
 * Sin concepto de ingreso la factura no se puede anotar en el Libro de ventas: se dice antes de enviar. Solo cuando el
 * servidor manda el concepto vacío.
 */
export function problemaDeConcepto(lineas: LineaEnFactura[], catalogo: Catalogo): string | null {
  const elegidos = lineas.map((linea) => catalogo.get(linea.productoId ?? ''));
  const sin = elegidos.find((producto) => producto?.conceptoDeIngresoId === null);
  return sin ? `«${sin.nombre}» no tiene concepto de ingreso: asígneselo en Productos.` : null;
}
