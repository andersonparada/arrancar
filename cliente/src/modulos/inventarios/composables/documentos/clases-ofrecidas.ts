import type { ClaseDeDocumento } from '../../servicios/documentos.api';
import { ETIQUETAS_DE_CLASE } from '../compartido/etiquetas';

/** Los módulos que crean cada clase de movimiento (basta uno activo); las que no están aquí son de la bodega. */
const MODULOS_DE_LA_CLASE: Partial<Record<ClaseDeDocumento, string | string[]>> = {
  recepcion_de_compra: 'libro-de-compras',
  devolucion_a_proveedor: 'libro-de-compras',
  rebaja_de_costo: 'libro-de-compras',
  costo_adicional: 'libro-de-compras',
  salida_por_venta: 'cuentas-por-cobrar',
  devolucion_de_venta: 'cuentas-por-cobrar',
  salida_a_produccion: ['cultivos', 'produccion'],
  entrada_de_produccion: ['cultivos', 'produccion'],
  devolucion_de_obra: 'activos-fijos',
};

/** «Me llegó» todavía no tiene pantallas: no se ofrece a nadie (los movimientos ya hechos sí se ven). */
const SIN_PANTALLA_TODAVIA: readonly string[] = ['entrada_por_facturar', 'devolucion_por_facturar'];

/** Las clases por las que se ofrece filtrar. Los movimientos ya hechos se siguen viendo en «Todas las clases». */
export function clasesOfrecidas(moduloActivo: (clave: string) => boolean): Record<string, string> {
  const ofrecidas = Object.entries(ETIQUETAS_DE_CLASE).filter(([clase]) => {
    const modulos = MODULOS_DE_LA_CLASE[clase as ClaseDeDocumento];
    return !SIN_PANTALLA_TODAVIA.includes(clase) && (!modulos || [modulos].flat().some(moduloActivo));
  });
  return Object.fromEntries(ofrecidas);
}
