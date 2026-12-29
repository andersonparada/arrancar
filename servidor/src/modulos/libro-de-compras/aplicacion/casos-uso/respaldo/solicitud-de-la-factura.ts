import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DocumentoDeCompra } from '../../../dominio/documento-de-compra.js';
import { lineasConElRedondeo } from '../../../dominio/respaldo-de-recibo.js';
import type { FacturaDeReciboSolicitada } from '../../dto/respaldo.dto.js';
import type { SolicitudDeLinea, SolicitudSinResolver } from '../../dto/solicitud-de-documento.js';

export const OBSERVACION_DE_REGIMEN = 'La compra se hizo en un régimen sin crédito de IVA.';

/** Las líneas de los recibos, una detrás de otra y sin marca de inventario: la factura no vuelve a entrar a bodega. */
const lineasDe = (recibos: readonly DocumentoDeCompra[], diferenciaCentavos: number): SolicitudDeLinea[] =>
  lineasConElRedondeo(
    recibos.flatMap((recibo) => recibo.lineas),
    diferenciaCentavos,
  ).map((linea) => ({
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

/** Los recibos que respalda la factura, ya en orden, y lo que su total se aparta de ellos. */
export interface RecibosDeLaFactura {
  recibos: DocumentoDeCompra[];
  diferenciaCentavos: number;
}

/**
 * La solicitud de registro de la factura de uno o varios recibos: mismo proveedor, sus líneas y el destino del más
 * antiguo. Con `sinCredito` el IVA se queda en el costo (la compra se hizo en un régimen que no lo acreditaba).
 */
export function solicitudDeLaFactura(
  { recibos, diferenciaCentavos }: RecibosDeLaFactura,
  factura: FacturaDeReciboSolicitada,
  sinCredito: boolean,
): SolicitudSinResolver {
  const { total: _total, otrosRecibos: _otros, ...datos } = factura;
  const causa = sinCredito ? { otraCausaSinCredito: true, observaciones: OBSERVACION_DE_REGIMEN } : {};
  return {
    ...datos,
    ...valoresFijos,
    ajustesDeRetenciones: [],
    ...causa,
    proveedorId: recibos[0]!.proveedorId,
    destino: recibos[0]!.destino,
    lineas: lineasDe(recibos, diferenciaCentavos),
  };
}
