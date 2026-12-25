import { createHash } from 'node:crypto';
import type { SolicitudDeVentaConFactura } from '../../../dto/venta-con-factura.dto.js';
import type { SolicitudDeVenta } from '../../../dto/venta.dto.js';
import { hashDelContenido } from '../hashes-de-venta.js';

/** La misma venta que entienden las reglas comunes: de entrega inmediata, sin forma ni motivo de control. */
export function comoSolicitudDeVenta(solicitud: SolicitudDeVentaConFactura): SolicitudDeVenta {
  const {
    tipoDte: _tipo,
    serie: _serie,
    numero: _numero,
    autorizacion: _autorizacion,
    tipoConfirmado: _confirmado,
    ...resto
  } = solicitud;
  const { fechaDeEmision, localidadId: _localidad, total: _total, ...venta } = resto;
  return {
    ...venta,
    formaId: '',
    entrega: 'entregada',
    fecha: fechaDeEmision,
    motivoDeControl: null,
    motivoDeControlTexto: null,
    motivoDeRetrofecha: null,
    autorizacionDeDescuentoId: null,
    autorizacionDeRetrofechaId: null,
  };
}

/** El contenido común más lo de la factura y los precios escritos, para reconocer un reintento (§4.7). */
export function hashDeVentaConFactura(solicitud: SolicitudDeVentaConFactura): string {
  const { tipoDte, serie, numero, autorizacion, localidadId, total, lineas } = solicitud;
  const factura = [tipoDte, serie.toUpperCase(), numero, autorizacion.toLowerCase(), localidadId, total];
  return createHash('sha256')
    .update(
      JSON.stringify([
        hashDelContenido(comoSolicitudDeVenta(solicitud)),
        factura,
        lineas.map((linea) => linea.precioUnitario),
      ]),
    )
    .digest('hex');
}
