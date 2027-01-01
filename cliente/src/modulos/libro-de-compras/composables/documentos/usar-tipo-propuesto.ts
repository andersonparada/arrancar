import { apiLibroDeCompras } from '../../servicios/libro-de-compras.api';
import type { EdicionDeDocumento } from './edicion-de-documento';
import { TIPO_POR_OMISION, tipoAlElegirProveedor } from './tipo-propuesto';

/**
 * Al elegir el proveedor propone el tipo de documento de su régimen de IVA. Si no se pueden traer sus datos (sin
 * permiso, sin conexión) el tipo queda como estaba y el servidor avisa si no corresponde.
 */
export function usarTipoPropuesto(edicion: EdicionDeDocumento) {
  let propuesto = TIPO_POR_OMISION;
  return async (proveedorId: string): Promise<void> => {
    const datos = await apiLibroDeCompras.obtenerDatosFiscalesDeProveedor(proveedorId).catch(() => null);
    if (!datos || edicion.proveedorId !== proveedorId) return;
    const tipo = tipoAlElegirProveedor(edicion.tipoDte, propuesto, datos.regimenIva);
    if (tipo === edicion.tipoDte) return;
    propuesto = tipo;
    edicion.tipoDte = tipo;
  };
}
