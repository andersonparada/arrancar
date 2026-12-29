import type { ArchivosXml } from '../../core/compartido/aplicacion/archivos-xml.js';
import type { Auditoria } from '../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { recursoDeSusArchivos, type Solicitud } from '../dominio/solicitud/solicitud.js';
import type { CertificacionLeida } from '../dominio/xml/leer-dte.js';
import { RECURSO_DE_SOLICITUDES } from './casos-uso/solicitudes/recurso.js';
import type { CambiosDelEnvio, RepositorioDelEnvio } from './puertos/repositorio-del-envio.js';

export interface PorArchivar {
  operador: Operador;
  solicitud: Solicitud;
  certificacion: CertificacionLeida;
  xml: Buffer;
  esDePractica: boolean;
  /** Lo que no detiene la certificación, pero conviene que quede escrito. */
  avisos?: readonly string[];
}

interface Dependencias {
  archivos: ArchivosXml;
  auditoria: Auditoria;
}

const nombreDelArchivo = ({ solicitud, certificacion, esDePractica }: PorArchivar) =>
  `${esDePractica ? 'PRACTICA-SIN-VALIDEZ-' : ''}${solicitud.tipoDte}-${certificacion.autorizacion}.xml`;

function cambiosDeLaCertificada(certificacion: CertificacionLeida, xmlArchivoId: string): CambiosDelEnvio {
  const { autorizacion, serie, numero, certificadoEn, nitDelCertificador, nombreDelCertificador } = certificacion;
  return {
    estado: 'certificada',
    motivoDeRevision: null,
    codigoDeRechazo: null,
    motivoDeRechazo: null,
    autorizacion,
    serie,
    numero,
    certificadoEn: new Date(certificadoEn),
    nitDelCertificador,
    nombreDelCertificador,
    xmlArchivoId,
    aceptacion: 'sin_confirmar',
    proximoIntentoEn: new Date(),
  };
}

/**
 * Archiva el XML, deja el rastro y dice cómo queda la solicitud certificada. Corre dentro de la unidad de trabajo de
 * quien llama; lo usan el motor y quien sube el XML a mano.
 */
export async function archivarCertificacion(
  { archivos, auditoria }: Dependencias,
  datos: PorArchivar,
): Promise<CambiosDelEnvio> {
  const { operador, solicitud, certificacion, xml } = datos;
  const guardado = await archivos.guardar(operador, {
    contenido: xml,
    nombre: nombreDelArchivo(datos),
    recursoDueno: recursoDeSusArchivos(solicitud),
  });
  await auditoria.registrar({
    recurso: RECURSO_DE_SOLICITUDES,
    registroId: solicitud.id,
    accion: 'crear',
    anterior: {
      certificada: certificacion.autorizacion,
      por: 'el sistema, a petición de quien la pidió',
      ...(datos.avisos?.length ? { avisos: datos.avisos } : {}),
    },
  });
  return cambiosDeLaCertificada(certificacion, guardado.id);
}

/**
 * Deja anulada la factura que una solicitud de anulación pedía anular, con su rastro, y dice cómo queda esa solicitud.
 * Corre dentro de la unidad de trabajo de quien llama; lo usan el motor y quien la confirma con la constancia.
 */
export async function darPorAnulada(
  { envio, auditoria }: { envio: Pick<RepositorioDelEnvio, 'marcarAnulada'>; auditoria: Auditoria },
  { solicitud, por, motivo = null }: { solicitud: Solicitud; por: string; motivo?: string | null },
): Promise<CambiosDelEnvio> {
  const ahora = new Date();
  await envio.marcarAnulada(solicitud.solicitudAnuladaId!, ahora);
  await auditoria.registrar({
    recurso: RECURSO_DE_SOLICITUDES,
    registroId: solicitud.solicitudAnuladaId!,
    accion: 'anular',
    motivo,
    anterior: { anulacion: solicitud.id, por },
  });
  const anulada = { certificadoEn: ahora, anuladoEn: ahora, proximoIntentoEn: ahora };
  return { estado: 'certificada', motivoDeRevision: null, ...anulada };
}
