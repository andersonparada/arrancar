import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { SolicitudArmada } from '../../../dominio/armado-del-documento.js';
import type { DocumentoDeVenta } from '../../../dominio/documento-de-venta.js';
import type { SolicitudDeDocumentoDeVenta } from '../../dto/solicitud-de-documento.js';
import type { ClaveDeDocumentoDeVenta } from '../../puertos/puertos-de-documentos.js';

/** Lo que identifica al documento para no registrarlo dos veces. */
export const claveDe = (documento: DocumentoDeVenta): ClaveDeDocumentoDeVenta => ({
  tipoOTipoDte: documento.tipoDte ?? documento.tipo,
  serie: documento.serie,
  numero: documento.numero,
  autorizacionFel: documento.autorizacionFel,
});

/** La solicitud con el tipo resuelto, las líneas en centavos y el IVA del DTE en centavos. */
export function solicitudArmada(
  solicitud: SolicitudDeDocumentoDeVenta,
  resto: Pick<SolicitudArmada, 'tipo' | 'tipoDte' | 'lineas'>,
): SolicitudArmada {
  return { ...solicitud, ...resto, ivaDelDte: solicitud.ivaDelDte ? aCentavos(solicitud.ivaDelDte) : null };
}
