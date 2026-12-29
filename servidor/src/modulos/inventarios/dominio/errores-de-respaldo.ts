import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** La factura de un recibo no puede rebajar (o devolver) el costo de una de sus líneas (FAC-LLEGA). */
export class CostoDelReciboOcupado extends ReglaDeNegocioInfringida {
  readonly codigo = 'costo_del_recibo_ocupado';
}

export const lineaRecibidaAMedias = (documento: string) =>
  new CostoDelReciboOcupado(
    `El recibo ${documento} está recibido a medias. Reciba lo que falta en «Por recibir» y vuelva a anotar la factura.`,
  );

export const lineaApartada = (documento: string) =>
  new CostoDelReciboOcupado(
    `Una línea del recibo ${documento} está apartada de «Por recibir» (o tiene un resto que nunca llegó). Devuélvala a la bandeja y vuelva a intentar.`,
  );

export const apartadaDespuesDeLaFactura = (documento: string) =>
  new CostoDelReciboOcupado(
    `Una línea del recibo ${documento} se apartó de «Por recibir» después de anotar la factura. Devuélvala a la bandeja y vuelva a anular la factura.`,
  );

export const recibidaDespuesDeLaFactura = (documento: string) =>
  new CostoDelReciboOcupado(
    `La mercadería del recibo ${documento} entró a bodega ya sin el IVA, después de anotar la factura. Anule primero esa recepción, anule la factura y vuelva a recibirla.`,
  );

export const rebajaDeUnaFactura = () =>
  new CostoDelReciboOcupado(
    'Esta rebaja la hizo la factura de un recibo: se deshace anulando esa factura en el Libro de compras.',
  );
