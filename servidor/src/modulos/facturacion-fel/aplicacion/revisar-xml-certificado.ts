import type { DocumentoNeutral } from '../../core/contratos/facturacion-fel.contratos.js';
import { compararDte, dteEsperado } from '../dominio/xml/comparar-dte.js';
import { leerDte, type CertificacionLeida, type DteLeido } from '../dominio/xml/leer-dte.js';
import type { LectorDeXml } from './puertos/lector-de-xml.js';

export type Revision =
  { certificacion: CertificacionLeida } | { motivo: 'ilegible' } | { motivo: 'no_coincide'; campos: string[] };

interface PorRevisar {
  xml: Buffer;
  documento: DocumentoNeutral;
  /** La que ya se conoce, si el certificador la dijo aparte. */
  autorizacion: string | null;
}

function leer(lector: LectorDeXml, xml: Buffer): DteLeido | null {
  try {
    return leerDte(lector.leer(xml));
  } catch {
    return null;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA_Y_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/;

/** Lo que dio el certificador se puede guardar: con un dato mal formado la solicitud no avanzaría nunca (§7.1). */
function seEntiende({ autorizacion, serie, numero, certificadoEn }: CertificacionLeida): boolean {
  const conFecha = FECHA_Y_HORA.test(certificadoEn) && !Number.isNaN(Date.parse(certificadoEn));
  return UUID.test(autorizacion) && Boolean(serie) && Boolean(numero) && conFecha;
}

/** El XML certificado tiene que decir exactamente lo que se pidió (M3). */
export function revisarXmlCertificado(lector: LectorDeXml, { xml, documento, autorizacion }: PorRevisar): Revision {
  const leido = leer(lector, xml);
  if (!leido?.certificacion || !seEntiende(leido.certificacion)) return { motivo: 'ilegible' };
  const campos = compararDte(dteEsperado(documento), leido);
  const otra = autorizacion && autorizacion.toUpperCase() !== leido.certificacion.autorizacion.toUpperCase();
  if (otra) campos.push('autorizacion');
  return campos.length > 0 ? { motivo: 'no_coincide', campos } : { certificacion: leido.certificacion };
}
