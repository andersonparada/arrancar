import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SolicitudResuelta } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { VentaCertificada } from '../../../dominio/eventos-de-ventas.js';
import {
  DineroDeLaCertificada,
  type DependenciasDelDinero,
} from '../../apoyo/ventas/certificador/dinero-de-la-certificada.js';
import {
  FacturaCertificada,
  type Certificada,
  type DependenciasDeLaFactura,
  type FacturaEscrita,
} from '../../apoyo/ventas/certificador/factura-certificada.js';
import {
  SustitucionCertificada,
  type DependenciasDeSustitucion,
} from '../../apoyo/ventas/certificador/sustitucion-certificada.js';
import { RECURSO_DE_LA_SOLICITUD } from '../../apoyo/ventas/certificador/certificacion-de-la-venta.js';
import {
  bajandoElDinero,
  CasoDeUsoConFuncion,
  segunLaOperacion,
  type GuardiaDeFunciones,
} from '../../guardia-de-funciones.js';
import type { VentasPorCertificar } from '../../puertos/puertos-de-certificacion-de-venta.js';
import type { VentasQueSeCertifican } from '../../puertos/puertos-de-venta-certificada.js';

export type DependenciasDeRegistrarVentaCertificada = DependenciasDeLaFactura &
  DependenciasDelDinero &
  DependenciasDeSustitucion & {
    guardia: GuardiaDeFunciones;
    ventas: VentasQueSeCertifican;
    porCertificar: VentasPorCertificar;
  };

/**
 * La respuesta del certificador a una venta pendiente (§8.2, transacción 2): certificada, escribe el documento del
 * Libro, el cargo, la certificación y los recibos; rechazada, la deja rechazada. Toma la venta `for update` antes que
 * nada y, si ya se registró, solo acusa recibo: repetir el aviso no duplica.
 */
export class RegistrarVentaCertificada extends CasoDeUsoConFuncion<SolicitudResuelta, void> {
  /** Aplicar el anticipo baja el dinero guardado. */
  readonly requisito = bajandoElDinero(
    segunLaOperacion('Registra la factura de una venta ya hecha, con las funciones que tenía al venderse.'),
  );
  private readonly factura: FacturaCertificada;
  private readonly dinero: DineroDeLaCertificada;
  private readonly sustitucion: SustitucionCertificada;

  constructor(private readonly dependencias: DependenciasDeRegistrarVentaCertificada) {
    super(dependencias.guardia);
    this.factura = new FacturaCertificada(dependencias);
    this.dinero = new DineroDeLaCertificada(dependencias);
    this.sustitucion = new SustitucionCertificada(dependencias, this.factura);
  }

  protected async correr(operador: Operador, aviso: SolicitudResuelta): Promise<void> {
    // La respuesta de una anulación la atiende `ConfirmarAnulacionCertificada`.
    if (aviso.recurso !== RECURSO_DE_LA_SOLICITUD || aviso.operacion !== 'emitir') return;
    const venta = await this.dependencias.ventas.tomar(aviso.documentoId);
    // Sin acuse se vuelve a avisar.
    if (!venta) return;
    if (venta.estadoFiscal === 'por_certificar') await this.resolver(operador, aviso, venta);
    else if (venta.estadoFiscal === 'certificado') await this.sustitucion.registrar(operador, aviso, venta);
    aviso.acusarRecibo();
  }

  private async resolver(operador: Operador, aviso: SolicitudResuelta, venta: Certificada['venta']): Promise<void> {
    const { ventas, porCertificar } = this.dependencias;
    if (aviso.resultado === 'rechazada') return ventas.rechazar(aviso.documentoId);
    const factura = await porCertificar.leer(aviso.documentoId);
    const datos: Certificada = { aviso: { ...aviso, dte: aviso.dte! }, venta, factura };
    const escrita = await this.factura.registrar(operador, datos);
    await this.cobrar(operador, datos, escrita);
    await ventas.certificar(aviso.documentoId, escrita);
    await this.publicar(operador, datos, escrita);
  }

  private async cobrar(operador: Operador, { venta, factura }: Certificada, escrita: FacturaEscrita): Promise<void> {
    const { cargoId, porCobrarCentavos, fechaDeEmision } = escrita;
    if (!cargoId) return;
    await this.dinero.registrar(operador, {
      ...{ venta, ventaId: factura.ventaId, clienteId: factura.clienteId!, cargoId, fecha: fechaDeEmision },
      ...{ faltaCentavos: porCobrarCentavos, fechaDeLaEntrega: factura.fechaDeEntrega! },
    });
  }

  private publicar(
    { empresaId }: Operador,
    { factura }: Certificada,
    { fechaDeEmision }: FacturaEscrita,
  ): Promise<void> {
    const { ventaId, fechaDeEntrega } = factura;
    return this.dependencias.publicadorDeEventos.publicar([
      new VentaCertificada({ empresaId, ventaId, fecha: fechaDeEmision, fechaDeLaEntrega: fechaDeEntrega! }),
    ]);
  }
}
