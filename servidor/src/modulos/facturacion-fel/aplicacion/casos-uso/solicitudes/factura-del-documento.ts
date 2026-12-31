import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ArchivosXml } from '../../../../core/compartido/aplicacion/archivos-xml.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type {
  ArchivoDeFactura,
  DuenoDeSolicitud,
  SolicitudDelDocumento,
} from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { nombreDelArchivoDeFactura } from '../../../dominio/solicitud/nombre-del-archivo.js';
import type { FacturasDeDocumentos, SolicitudConArchivos } from '../../puertos/facturas-de-documentos.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  facturas: FacturasDeDocumentos;
  documentos: Pick<DocumentosProtegidos, 'abrir'>;
  xml: Pick<ArchivosXml, 'leer'>;
}

const sinArchivos = ({ pdfArchivoId, xmlArchivoId, ...solicitud }: SolicitudConArchivos): SolicitudDelDocumento => ({
  ...solicitud,
  tienePdf: pdfArchivoId !== null,
  tieneXml: xmlArchivoId !== null,
});

/** En qué va la factura de un documento y sus archivos, para su dueño (quien ya revisó que se vea). */
export class FacturaDelDocumento {
  constructor(private readonly dependencias: Dependencias) {}

  estado(
    operador: Operador,
    { operacion, ...dueno }: DuenoDeSolicitud & { operacion?: 'emitir' | 'anular' },
  ): Promise<SolicitudDelDocumento | null> {
    const { unidadDeTrabajo, facturas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const solicitud = await facturas.ultima(dueno, operacion);
      return solicitud && sinArchivos(solicitud);
    });
  }

  sustituidas(operador: Operador, autorizaciones: string[]) {
    const { unidadDeTrabajo, facturas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => facturas.sustituidas(autorizaciones));
  }

  archivo(operador: Operador, pedido: DuenoDeSolicitud & { tipo: 'pdf' | 'xml' }): Promise<ArchivoDeFactura | null> {
    const { unidadDeTrabajo, facturas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const solicitud = await facturas.ultima(pedido);
      const contenido = solicitud && (await this.contenido(solicitud, pedido));
      if (!contenido) return null;
      const tipoMime = pedido.tipo === 'pdf' ? ('application/pdf' as const) : ('application/xml' as const);
      return { contenido, tipoMime, nombre: nombreDelArchivoDeFactura(solicitud, pedido.tipo) };
    });
  }

  private async contenido(solicitud: SolicitudConArchivos, pedido: DuenoDeSolicitud & { tipo: 'pdf' | 'xml' }) {
    const { documentos, xml } = this.dependencias;
    const id = pedido.tipo === 'pdf' ? solicitud.pdfArchivoId : solicitud.xmlArchivoId;
    if (!id) return null;
    if (pedido.tipo === 'xml') return xml.leer(id, pedido.recurso);
    const abierto = await documentos.abrir(id, pedido.recurso);
    return Buffer.concat(await abierto.contenido.toArray());
  }
}
