import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DocumentoDeCompra } from '../../../dominio/documento-de-compra.js';
import type { FacturaDeReciboSolicitada } from '../../dto/respaldo.dto.js';
import type { SolicitudDeLinea, SolicitudSinResolver } from '../../dto/solicitud-de-documento.js';

export const OBSERVACION_DE_REGIMEN = 'La compra se hizo en un régimen sin crédito de IVA.';

/** Las líneas del recibo tal cual, sin marca de inventario: la factura no vuelve a entrar a bodega. */
const lineasDe = (recibo: DocumentoDeCompra): SolicitudDeLinea[] =>
  recibo.lineas.map((linea) => ({
    conceptoId: linea.conceptoId,
    descripcion: linea.descripcion,
    tipo: linea.tipo,
    esActivoFijo: false,
    esInventario: false,
    combustibleId: null,
    galones: null,
    total: deCentavos(linea.total),
    exento: linea.exento > 0 ? deCentavos(linea.exento) : null,
    otrosImpuestos: linea.otrosImpuestos > 0 ? deCentavos(linea.otrosImpuestos) : null,
  }));

const valoresFijos = {
  motivoFueraDelLibro: null,
  noVinculado: false,
  documentoAfectadoId: null,
  nitReceptor: null,
};

/**
 * La solicitud de registro de la factura de un recibo: mismo proveedor, mismas líneas y mismo destino. Con `sinCredito`
 * el IVA se queda en el costo (la compra se hizo en un régimen que no lo acreditaba).
 */
export function solicitudDeLaFactura(
  recibo: DocumentoDeCompra,
  factura: FacturaDeReciboSolicitada,
  sinCredito: boolean,
): SolicitudSinResolver {
  const { total: _total, ...datos } = factura;
  const causa = sinCredito ? { otraCausaSinCredito: true, observaciones: OBSERVACION_DE_REGIMEN } : {};
  return {
    ...datos,
    ...valoresFijos,
    ajustesDeRetenciones: [],
    ...causa,
    proveedorId: recibo.proveedorId,
    destino: recibo.destino,
    lineas: lineasDe(recibo),
  };
}
