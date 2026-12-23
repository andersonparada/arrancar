import type { ClaseDeDocumento } from '../../servicios/documentos.api';
import { ETIQUETAS_DE_CLASE } from '../compartido/etiquetas';

/** El módulo que crea cada clase de movimiento; las que no están aquí son de la bodega. */
const MODULO_DE_LA_CLASE: Partial<Record<ClaseDeDocumento, string>> = {
  recepcion_de_compra: 'libro-de-compras',
  devolucion_a_proveedor: 'libro-de-compras',
  rebaja_de_costo: 'libro-de-compras',
  costo_adicional: 'libro-de-compras',
  salida_por_venta: 'cuentas-por-cobrar',
  devolucion_de_venta: 'cuentas-por-cobrar',
  salida_a_produccion: 'cultivos',
  entrada_de_produccion: 'cultivos',
  devolucion_de_obra: 'activos-fijos',
};

/** Las clases por las que se ofrece filtrar. Los movimientos ya hechos se siguen viendo en «Todas las clases». */
export function clasesOfrecidas(moduloActivo: (clave: string) => boolean): Record<string, string> {
  const ofrecidas = Object.entries(ETIQUETAS_DE_CLASE).filter(([clase]) => {
    const modulo = MODULO_DE_LA_CLASE[clase as ClaseDeDocumento];
    return !modulo || moduloActivo(modulo);
  });
  return Object.fromEntries(ofrecidas);
}
