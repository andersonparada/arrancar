import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { SolicitudResuelta } from '../../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../../../../core/compartido/dominio/fecha-local.js';
import type { OrdenesDeSustitucion } from '../../../puertos/puertos-de-facturas.js';
import type { RepositorioDeDocumentos } from '../../../puertos/puertos-de-documentos.js';
import type { VentasPorCertificar } from '../../../puertos/puertos-de-certificacion-de-venta.js';
import type {
  VentaPorRegistrarCertificada,
  VentasQueSeSustituyen,
} from '../../../puertos/puertos-de-venta-certificada.js';
import type { FacturaCertificada } from './factura-certificada.js';

export interface DependenciasDeSustitucion {
  porCertificar: VentasPorCertificar;
  sustituciones: VentasQueSeSustituyen;
  libro: OrdenesDeSustitucion;
  documentosDeCartera: Pick<RepositorioDeDocumentos, 'renumerarDelLibro'>;
}

/**
 * La sustituta de una factura que la SAT rechazó quedó certificada: el documento del libro y su cargo en la cartera
 * cambian de numeración (la fecha de la deuda no) y la venta pasa a la certificación nueva. No hay segundo ingreso, cargo, recibo ni salida.
 */
export class SustitucionCertificada {
  constructor(
    private readonly dependencias: DependenciasDeSustitucion,
    private readonly factura: FacturaCertificada,
  ) {}

  /** Sin nada que sustituir (un aviso repetido o la solicitud fallida) no hace nada. */
  async registrar(operador: Operador, aviso: SolicitudResuelta, venta: VentaPorRegistrarCertificada): Promise<void> {
    if (aviso.resultado !== 'certificada') return;
    const actual = (await this.dependencias.sustituciones.tomarParaSustituir(aviso.documentoId))?.certificacion;
    if (actual?.estadoSat !== 'rechazado' || actual.solicitudId === aviso.solicitudId) return;
    const fechaDeEmision = fechaLocalEn(aviso.dte!.emitidoEn, ZONA_HORARIA_POR_OMISION);
    const documentoDeLibroId = actual.documentoDeLibroId!;
    const numeracion = await this.dependencias.libro.sustituir(operador, {
      ...{ documentoId: documentoDeLibroId, serie: aviso.serie!, numero: aviso.numero! },
      ...{ autorizacionFel: aviso.autorizacion!, fechaEmision: fechaDeEmision },
      motivoDelMesDeclarado: aviso.motivoDelMesDeclarado,
    });
    await this.dependencias.documentosDeCartera.renumerarDelLibro(documentoDeLibroId, numeracion);
    await this.certificar(operador, { aviso, venta, documentoDeLibroId, fechaDeEmision, numeracion });
  }

  private async certificar(
    operador: Operador,
    datos: {
      aviso: SolicitudResuelta;
      venta: VentaPorRegistrarCertificada;
      documentoDeLibroId: string;
      fechaDeEmision: string;
      numeracion: { serie: string; numero: string };
    },
  ): Promise<void> {
    const { porCertificar, sustituciones } = this.dependencias;
    const { aviso, venta, numeracion, documentoDeLibroId, fechaDeEmision } = datos;
    const factura = await porCertificar.leer(aviso.documentoId);
    const certificacionId = await this.factura.certificar(
      operador,
      { aviso: { ...aviso, dte: aviso.dte! }, venta, factura },
      { ...numeracion, documentoId: documentoDeLibroId, fechaDeEmision },
    );
    const numeroDeFactura = `${numeracion.serie}-${numeracion.numero}`;
    await sustituciones.sustituirCertificacion(aviso.documentoId, { certificacionId, numeroDeFactura });
  }
}
