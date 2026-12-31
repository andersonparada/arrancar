import type { Auditoria } from '../../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { AnulacionDeFactura } from '../../../../dominio/anulacion-de-venta-con-factura.js';
import type { CertificacionesDeVentas, CertificacionGuardada } from '../../../puertos/puertos-de-certificaciones.js';
import type { ModuloDeFacturas, OrdenesDeFactura } from '../../../puertos/puertos-de-facturas.js';
import type { VentaParaAnular } from '../../../puertos/puertos-de-ventas.js';

export const RECURSO_DE_CERTIFICACIONES = 'cuentas-por-cobrar.certificaciones-fel';

export interface PiezasDeAnulacionDeFactura {
  auditoria: Auditoria;
  certificaciones: CertificacionesDeVentas;
  facturas: OrdenesDeFactura;
  moduloDeFacturas: ModuloDeFacturas;
}

export interface FacturaPorAnular {
  operador: Operador;
  venta: Pick<VentaParaAnular, 'certificacionId'>;
  motivo: string;
  factura: AnulacionDeFactura | null;
  motivoDelMesDeclarado?: string | null | undefined;
}

/**
 * Lo que la anulación de una venta hace con su factura, con la venta ya anulada: la certificación se descarta o se
 * anota como anulada en la SAT, el Libro de ventas anula su documento y queda en la auditoría como estaba.
 */
export class AnulacionDeLaFacturaDeVenta {
  constructor(private readonly piezas: PiezasDeAnulacionDeFactura) {}

  /**
   * @returns los avisos del Libro de ventas (mes por rectificar, plazo de la SAT, retenciones).
   * @throws CertificacionFelInmutable y las del Libro de ventas al anular.
   */
  async anular(pedido: FacturaPorAnular): Promise<string[]> {
    const { operador, venta, motivo, factura, motivoDelMesDeclarado } = pedido;
    if (!factura || !venta.certificacionId) return [];
    await this.piezas.moduloDeFacturas.exigirActivo(operador);
    const anterior = (await this.piezas.certificaciones.buscar(venta.certificacionId))!;
    const { fechaDeAnulacion, avisos } = await this.piezas.facturas.anular(operador, {
      documentoId: anterior.documentoDeLibroId!,
      causa: factura.causa,
      motivo,
      fechaDeAnulacion: factura.fecha,
      motivoDelMesDeclarado,
    });
    // La fecha de la anulación en la SAT es una sola: la que quedó en el libro.
    await this.marcarLaCertificacion(anterior, { factura, motivo, fecha: fechaDeAnulacion });
    await this.piezas.auditoria.registrar({
      ...{ recurso: RECURSO_DE_CERTIFICACIONES, registroId: anterior.id, accion: 'anular' },
      ...{ motivo: `${factura.causa}: ${motivo}`, anterior },
    });
    return avisos;
  }

  private marcarLaCertificacion(
    { id }: CertificacionGuardada,
    { factura, motivo, fecha }: { factura: AnulacionDeFactura; motivo: string; fecha: string },
  ): Promise<void> {
    const { certificaciones } = this.piezas;
    // La certificación se queda como rechazada.
    if (factura.causa === 'rechazada_por_la_sat') return Promise.resolve();
    if (factura.causa === 'error_de_captura') return certificaciones.descartar(id);
    return certificaciones.anotarAnulacionEnLaSat(id, { fecha, motivo });
  }
}
