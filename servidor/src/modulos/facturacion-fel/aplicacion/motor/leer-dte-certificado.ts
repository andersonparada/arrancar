import type { DteCertificado } from '../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { aEscala, dividirRedondeando, potencia } from '../../dominio/documento/decimales.js';
import { recursoDeSusArchivos, type Solicitud } from '../../dominio/solicitud/solicitud.js';
import { leerDte } from '../../dominio/xml/leer-dte.js';
import type { DependenciasDelMotor } from './dependencias.js';

/** Los decimales que admite el XML. */
const ESCALA = 10;

/** El IVA del XML a centavos, redondeando una sola vez. */
export const ivaEnCentavos = (texto: string): number =>
  Number(dividirRedondeando(aEscala(texto, ESCALA)!, potencia(ESCALA - 2)));

/** Lo que el dueño necesita del XML archivado para registrar la factura; nulo si no es una emisión certificada. */
export async function leerDteCertificado(
  { archivos, lector }: Pick<DependenciasDelMotor, 'archivos' | 'lector'>,
  solicitud: Solicitud,
): Promise<DteCertificado | null> {
  if (solicitud.operacion !== 'emitir' || solicitud.estado !== 'certificada' || !solicitud.xmlArchivoId) return null;
  const xml = await archivos.leer(solicitud.xmlArchivoId, recursoDeSusArchivos(solicitud));
  const dte = leerDte(lector.leer(xml));
  return {
    emitidoEn: new Date(dte.emitidoEn),
    codigoDeEstablecimiento: dte.establecimiento,
    nitDelEmisor: dte.nitDelEmisor,
    ivaCentavos: ivaEnCentavos(dte.totalDeIva),
  };
}
