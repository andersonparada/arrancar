import type { ArchivosXml } from '../../../../core/compartido/aplicacion/archivos-xml.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { AnulacionNeutral } from '../../../../core/contratos/facturacion-fel.contratos.js';
import type { PedidoDeAnulacion } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { VERSION_DEL_CATALOGO } from '../../../dominio/catalogo-de-la-sat/catalogo.js';
import { ConexionNoDisponible, exigirEstado } from '../../../dominio/conexion.js';
import { SolicitudYaResuelta } from '../../../dominio/solicitud/errores.js';
import { exigirMotivoDeAnulacion, exigirQueNoSeaSoporte } from '../../../dominio/solicitud/resolver.js';
import { recursoDeSusArchivos, type Solicitud } from '../../../dominio/solicitud/solicitud.js';
import { generarXmlDeAnulacion } from '../../../dominio/xml/generar-xml.js';
import { leerDte } from '../../../dominio/xml/leer-dte.js';
import { huellaDe } from '../../preparar-documento.js';
import type { DespertadorDelEnvio } from '../../puertos/despertador-del-envio.js';
import type { LectorDeXml } from '../../puertos/lector-de-xml.js';
import type { RepositorioDeConexiones } from '../../puertos/repositorio-de-conexiones.js';
import type { RepositorioDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  solicitudes: RepositorioDeSolicitudes;
  conexiones: Pick<RepositorioDeConexiones, 'consultar'>;
  archivos: ArchivosXml;
  lector: LectorDeXml;
  despertador: DespertadorDelEnvio;
}

export class SolicitarAnulacion {
  constructor(private readonly dependencias: Dependencias) {}

  /** Sale por la conexión que certificó (N4), con los datos exactos del XML certificado (N8). */
  ejecutar(operador: Operador, pedido: PedidoDeAnulacion): Promise<{ solicitudId: string }> {
    const { unidadDeTrabajo, solicitudes } = this.dependencias;
    exigirMotivoDeAnulacion(pedido.motivo);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const dueno = { recursoDueno: pedido.recurso, documentoDuenoId: pedido.documentoId };
      const enTramite = await solicitudes.viva({ ...dueno, operacion: 'anular' });
      if (enTramite) return { solicitudId: enTramite.id };
      const original = await this.exigirAnulable(operador, pedido);
      // La que se rechazó antes deja de pedir atención: se está volviendo a pedir.
      await solicitudes.atenderRechazadas({ ...dueno, operacion: 'anular' });
      return { solicitudId: await this.encolar(original, pedido) };
    });
  }

  private async exigirAnulable(operador: Operador, pedido: PedidoDeAnulacion): Promise<Solicitud> {
    const { solicitudId, recurso, documentoId } = pedido;
    const original = await this.dependencias.solicitudes.buscar(solicitudId);
    if (original?.recursoDueno !== recurso || original.documentoDuenoId !== documentoId) {
      throw new RecursoNoEncontrado('La factura');
    }
    if (original.operacion !== 'emitir' || original.estado !== 'certificada' || original.anuladoEn) {
      throw new SolicitudYaResuelta('Solo se anula una factura certificada que no esté ya anulada.');
    }
    const conexion = await this.dependencias.conexiones.consultar(original.conexionId);
    if (!conexion) throw new ConexionNoDisponible('La conexión que certificó la factura ya no existe.');
    exigirQueNoSeaSoporte(operador, conexion);
    exigirEstado(conexion, ['activa', 'solo_consulta'], 'usar para anular');
    return original;
  }

  private async anulacionDe(original: Solicitud, { anuladoEn, motivo }: PedidoDeAnulacion): Promise<AnulacionNeutral> {
    const { archivos, lector } = this.dependencias;
    const xml = await archivos.leer(original.xmlArchivoId!, recursoDeSusArchivos(original));
    const { nitDelEmisor, idDelReceptor, emitidoEn } = leerDte(lector.leer(xml));
    return { autorizacion: original.autorizacion!, nitDelEmisor, idDelReceptor, emitidoEn, anuladoEn, motivo };
  }

  private async encolar(original: Solicitud, pedido: PedidoDeAnulacion): Promise<string> {
    const anulacion = await this.anulacionDe(original, pedido);
    const nueva = {
      conexionId: original.conexionId,
      operacion: 'anular' as const,
      clase: 'documento' as const,
      recursoDueno: pedido.recurso,
      documentoDuenoId: pedido.documentoId,
      tipoDte: original.tipoDte,
      huellaDelDocumento: huellaDe(anulacion),
      versionDelCatalogo: VERSION_DEL_CATALOGO,
      emitidoEn: new Date(anulacion.emitidoEn),
      solicitudAnuladaId: original.id,
    };
    this.dependencias.despertador.despertar();
    const contenido = { documento: anulacion, xmlEnviado: generarXmlDeAnulacion(anulacion), frases: [] };
    return this.dependencias.solicitudes.crear(nueva, contenido);
  }
}
