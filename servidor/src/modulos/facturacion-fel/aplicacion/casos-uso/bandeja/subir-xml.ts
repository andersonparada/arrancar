import type { ArchivosXml } from '../../../../core/compartido/aplicacion/archivos-xml.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DocumentoNeutral } from '../../../../core/contratos/facturacion-fel.contratos.js';
import { SolicitudYaResuelta } from '../../../dominio/solicitud/errores.js';
import {
  exigirQueNoSeaSoporte,
  exigirQuienPuedeResolver,
  PERMISO_DE_RESOLVER,
  XmlNoCoincide,
} from '../../../dominio/solicitud/resolver.js';
import type { Solicitud } from '../../../dominio/solicitud/solicitud.js';
import { archivarCertificacion } from '../../certificar-solicitud.js';
import { cambiarConMiToma } from '../../motor/dependencias.js';
import type { DespertadorDelEnvio } from '../../puertos/despertador-del-envio.js';
import type { LectorDeXml } from '../../puertos/lector-de-xml.js';
import type { QuienesResuelven } from '../../puertos/quienes-resuelven.js';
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
  resuelven: QuienesResuelven;
  despertador: DespertadorDelEnvio;
}

interface Pedido {
  solicitudId: string;
  xml: Buffer;
  motivo?: string | null;
}

type ConQuienesResuelven = Pedido & { conPermisoDeResolver: readonly string[] };

/**
 * «Sí salió»: una persona trae el XML certificado. Pasa las mismas comparaciones que el del certificador y queda
 * marcado como de captura manual, sin verificar la firma (H3).
 */
export class SubirXmlCertificado {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(operador: Operador, pedido: Pedido): Promise<void> {
    const { unidadDeTrabajo, bandeja, despertador, resuelven } = this.dependencias;
    const conPermisoDeResolver = await resuelven.conElPermiso(operador.empresaId, PERMISO_DE_RESOLVER);
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const tomada = await bandeja.tomarParaResolver(pedido.solicitudId);
      if (tomada?.operacion !== 'emitir') throw new SolicitudYaResuelta();
      await this.certificar(operador, tomada, { ...pedido, conPermisoDeResolver });
      despertador.despertar();
    });
  }

  private async certificar(operador: Operador, tomada: Tomada, pedido: ConQuienesResuelven): Promise<void> {
    const { envio, conexiones } = this.dependencias;
    const { xml, motivo = null, conPermisoDeResolver } = pedido;
    const solicitud = (await envio.buscar(tomada.id))!;
    const conexion = (await conexiones.consultar(solicitud.conexionId))!;
    exigirQueNoSeaSoporte(operador, conexion);
    const quien = { ...operador, solicitadaPor: solicitud.solicitadaPor, conPermisoDeResolver, motivo };
    const autoaprobada = exigirQuienPuedeResolver(quien);
    const revision = await this.revisar(tomada, { xml, autorizacion: solicitud.autorizacion });
    const datos = { operador, solicitud, ...revision, xml, esDePractica: conexion.esDePractica };
    const cambios = await archivarCertificacion(this.dependencias, datos);
    await cambiarConMiToma(envio, tomada, { ...cambios, captura: 'manual', autoaprobada });
    await envio.liberarRespuestas(tomada);
    await cambiarConMiToma(envio, tomada, { soltar: true });
    await this.auditar({ ...solicitud, autoaprobada }, motivo);
  }

  private async auditar(anterior: Solicitud & { autoaprobada: boolean }, motivo: string | null): Promise<void> {
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_SOLICITUDES,
      registroId: anterior.id,
      accion: 'confirmar',
      anterior,
      motivo,
    });
  }

  private async revisar(tomada: Tomada, { xml, autorizacion }: { xml: Buffer; autorizacion: string | null }) {
    const { envio, lector } = this.dependencias;
    const contenido = (await envio.contenido(tomada))!;
    const documento = contenido.documento as DocumentoNeutral;
    const revision = revisarXmlCertificado(lector, { xml, documento, frases: contenido.frases, autorizacion });
    if ('certificacion' in revision) return revision;
    throw new XmlNoCoincide('campos' in revision ? revision.campos : ['xml']);
  }
}
