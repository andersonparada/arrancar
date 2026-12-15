import type { DatosDeLigaDeVenta, ModuloDeDocumentoDeVenta } from '../../servicios/ventas.api';
import { textoONulo } from '@/modulos/core/utilidades/edicion';

/** Lo que se escribe para ligar el documento de una venta de ganado. */
export interface EdicionDeLiga {
  abierta: boolean;
  /** La venta a la que se liga (su título para la ventana); `null` si la ventana está cerrada. */
  ventaId: string | null;
  ventaTitulo: string;
  modulo: ModuloDeDocumentoDeVenta;
  referencia: string;
  fecha: string;
}

export const ligaCerrada = (): EdicionDeLiga => ({
  abierta: false,
  ventaId: null,
  ventaTitulo: '',
  modulo: 'libro-de-ventas',
  referencia: '',
  fecha: '',
});

/** La ayuda del campo según dónde está el documento. */
export const AYUDA_DE_REFERENCIA: Record<ModuloDeDocumentoDeVenta, string> = {
  'libro-de-ventas': 'La autorización FEL de la factura: el código largo que lleva el documento.',
  'cuentas-por-cobrar': 'El número de la venta en Ventas y cobros y la fecha en que se hizo.',
};

/** Los errores por campo que se pueden detectar sin preguntar al servidor. */
export function erroresDeLiga(edicion: EdicionDeLiga): Record<string, string> {
  const errores: Record<string, string> = {};
  const referencia = edicion.referencia.trim();
  if (!referencia) errores.referencia = 'Escriba el dato con que se encuentra el documento.';
  else if (referencia.length > 60) errores.referencia = 'Lleva hasta 60 letras.';
  if (edicion.modulo === 'cuentas-por-cobrar' && !edicion.fecha.trim())
    errores.fecha = 'Escriba la fecha de esa venta: con ella se encuentra en Ventas y cobros.';
  return errores;
}

/** Lo que se manda al servidor; `null` si aún falta algo. La fecha solo viaja (y es obligatoria) en Ventas y cobros. */
export function datosDeLiga(edicion: EdicionDeLiga): DatosDeLigaDeVenta | null {
  if (Object.keys(erroresDeLiga(edicion)).length) return null;
  return {
    modulo: edicion.modulo,
    referencia: edicion.referencia.trim(),
    fecha: edicion.modulo === 'cuentas-por-cobrar' ? textoONulo(edicion.fecha) : null,
  };
}
