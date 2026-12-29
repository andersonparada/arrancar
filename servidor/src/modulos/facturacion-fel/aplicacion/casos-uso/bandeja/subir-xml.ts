import type { ArchivosXml } from '../../../../core/compartido/aplicacion/archivos-xml.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DocumentoNeutral } from '../../../../core/contratos/facturacion-fel.contratos.js';
import { SolicitudYaResuelta } from '../../../dominio/solicitud/errores.js';
import { exigirQuienPuedeResolver, XmlNoCoincide } from '../../../dominio/solicitud/resolver.js';
import { archivarCertificacion } from '../../certificar-solicitud.js';
import { cambiarConMiToma } from '../../motor/dependencias.js';
import type { DespertadorDelEnvio } from '../../puertos/despertador-del-envio.js';
import type { LectorDeXml } from '../../puertos/lector-de-xml.js';
import type { RepositorioDeBandeja } from '../../puertos/repositorio-de-bandeja.js';
import type { RepositorioDeConexiones } from '../../puertos/repositorio-de-conexiones.js';
import type { RepositorioDelEnvio, Tomada } from '../../puertos/repositorio-del-envio.js';
import { revisarXmlCertificado } from '../../revisar-xml-certificado.js';
import { RECURSO_DE_SOLICITUDES } from '../solicitudes/recurso.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  bandeja: RepositorioDeBandeja;
  envio: RepositorioDelEnvio;
  conexiones: Pick<RepositorioDeConexiones, 'consultar'>;
  archivos: ArchivosXml;
  lector: LectorDeXml;
  auditoria: Auditoria;
  despertador: DespertadorDelEnvio;
}

interface Pedido {
  solicitudId: string;
  xml: Buffer;
  motivo?: string | null;
}

/**
 * «Sí salió»: una persona trae el XML certificado. Pasa las mismas comparaciones que el del certificador y queda
 * marcado como de captura manual, sin verificar la firma (H3).
 */
export class SubirXmlCertificado {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, pedido: Pedido): Promise<void> {
    const { unidadDeTrabajo, bandeja, despertador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const tomada = await bandeja.tomarParaResolver(pedido.solicitudId);
      if (tomada?.operacion !== 'emitir') throw new SolicitudYaResuelta();
      await this.certificar(operador, tomada, pedido);
      despertador.despertar();
    });
  }

  private async certificar(operador: Operador, tomada: Tomada, pedido: Pedido): Promise<void> {
    const { envio, bandeja, conexiones, auditoria } = this.dependencias;
    const { xml, motivo = null } = pedido;
    const solicitud = (await envio.buscar(tomada.id))!;
    const personas = await bandeja.personasDeLaEmpresa();
    exigirQuienPuedeResolver({ ...operador, solicitadaPor: solicitud.solicitadaPor, personas, motivo });
    const certificacion = await this.revisar(tomada, { xml, autorizacion: solicitud.autorizacion });
    const conexion = (await conexiones.consultar(solicitud.conexionId))!;
    const datos = { operador, solicitud, certificacion, xml, esDePractica: conexion.esDePractica };
    const cambios = await archivarCertificacion(this.dependencias, datos);
    await cambiarConMiToma(envio, tomada, { ...cambios, captura: 'manual' });
    await envio.liberarRespuestas(tomada);
    await cambiarConMiToma(envio, tomada, { soltar: true });
    await auditoria.registrar({
      recurso: RECURSO_DE_SOLICITUDES,
      registroId: tomada.id,
      accion: 'confirmar',
      anterior: solicitud,
      motivo,
    });
  }

  private async revisar(tomada: Tomada, { xml, autorizacion }: { xml: Buffer; autorizacion: string | null }) {
    const { envio, lector } = this.dependencias;
    const documento = (await envio.contenido(tomada))!.documento as DocumentoNeutral;
    const revision = revisarXmlCertificado(lector, { xml, documento, autorizacion });
    if ('certificacion' in revision) return revision.certificacion;
    throw new XmlNoCoincide('campos' in revision ? revision.campos : ['xml']);
  }
}
