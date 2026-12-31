import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { NoHayQueSustituir } from '../../../dominio/errores-de-facturas.js';
import { fechaDeLaSustitucion } from '../../../dominio/reemision-de-factura.js';
import type { CertificacionDeLaVenta } from '../../apoyo/ventas/certificador/certificacion-de-la-venta.js';
import { recibosDeLaVenta } from '../../apoyo/ventas/cartera-de-venta.js';
import type { DependenciasDeCarteraDeVenta } from '../../apoyo/ventas/dependencias-de-cartera-de-venta.js';
import { RECURSO_DE_VENTAS } from '../../apoyo/ventas/dependencias-de-ventas.js';
import { exigirQuienVende } from '../../apoyo/ventas/exigir-quien-vende.js';
import { revisarMesDelImpuesto, type DependenciasDelMes } from '../../apoyo/ventas/rechazada/mes-del-impuesto.js';
import {
  soltarLaSustituta,
  tieneOtrosPapeles,
  tomarRechazada,
  type VentaRechazada,
} from '../../apoyo/ventas/rechazada/rechazada-por-resolver.js';
import type { VentaDto } from '../../dto/venta.dto.js';
import { CasoDeUsoConFuncion, segunLaOperacion, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { AjustesDeFacturas, SolicitudesDeLaVenta } from '../../puertos/puertos-de-certificacion-de-venta.js';
import type { FacturasDeVentas } from '../../puertos/puertos-de-factura-electronica.js';
import type { ModulosDeLaCertificacion } from '../../puertos/puertos-de-formas-con-certificador.js';
import type { NotasDeVenta } from '../../puertos/puertos-de-notas-de-venta.js';
import type { TramitesFel } from '../../puertos/puertos-de-tramites-fel.js';
import type { VentasQueSeSustituyen } from '../../puertos/puertos-de-venta-certificada.js';
import type { ConsultasDeVentas } from '../../puertos/puertos-de-ventas.js';

export interface DependenciasDeSustituirFactura {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  reloj: { hoy(operador: Operador): Promise<string> };
  modulos: ModulosDeLaCertificacion;
  ventas: VentasQueSeSustituyen;
  consultas: ConsultasDeVentas;
  cartera: DependenciasDeCarteraDeVenta;
  ajustes: AjustesDeFacturas;
  facturas: Pick<FacturasDeVentas, 'solicitud'>;
  solicitudes: SolicitudesDeLaVenta;
  certificacion: CertificacionDeLaVenta;
  notas: Pick<NotasDeVenta, 'deLaVenta'>;
  tramites: Pick<TramitesFel, 'vivoDeLaVenta'>;
  mes: DependenciasDelMes;
}

/**
 * «Emitir la factura que la sustituye» (§8.6): pide al certificador otra factura de la misma venta, con los mismos
 * datos. La venta, su cargo, sus recibos y su salida no se tocan; al certificarse cambia la numeración.
 */
export class SustituirFactura extends CasoDeUsoConFuncion<{ ventaId: string }, VentaDto> {
  readonly requisito = segunLaOperacion('Vuelve a pedir la factura de una venta ya hecha: no mueve caja ni cartera.');

  constructor(private readonly dependencias: DependenciasDeSustituirFactura) {
    super(dependencias.guardia);
  }

  protected override async antesDeAbrir(operador: Operador): Promise<void> {
    exigirQuienVende(operador);
  }

  /**
   * @throws RecursoNoEncontrado, NoHayQueSustituir, VentaCerradaSinFactura, ServicioSinCobrar,
   *   CambioDeRegimenEntreMeses, SustitutaEnCamino y las de pedir una factura.
   */
  protected async correr(operador: Operador, { ventaId }: { ventaId: string }): Promise<VentaDto> {
    await this.dependencias.modulos.exigirActivos(operador);
    const venta = await this.exigirSustituible(ventaId);
    const fecha = await this.fechaDe(operador, venta);
    const avisos = await revisarMesDelImpuesto(this.dependencias.mes, operador, {
      ...{ ventaId, fechaDeEmision: fecha, documentoDeLibroId: venta.certificacion.documentoDeLibroId },
    });
    const anterior = await this.dependencias.consultas.obtener(ventaId);
    const reemplazaAId = await soltarLaSustituta(this.dependencias, operador, ventaId);
    await this.dependencias.certificacion.pedir(operador, ventaId, { fecha, reemplazaAId });
    await this.dependencias.auditoria.registrar({
      ...{ recurso: RECURSO_DE_VENTAS, registroId: ventaId, accion: 'corregir', anterior },
      motivo: 'La SAT rechazó la factura: se emite la que la sustituye.',
    });
    const despues = await this.dependencias.consultas.obtener(ventaId);
    return { ...despues, avisos, recibos: await recibosDeLaVenta(this.dependencias.cartera, ventaId) };
  }

  private async exigirSustituible(ventaId: string): Promise<VentaRechazada> {
    const venta = await tomarRechazada(this.dependencias, ventaId);
    if (await tieneOtrosPapeles(this.dependencias, ventaId)) throw new NoHayQueSustituir();
    return venta;
  }

  private async fechaDe(operador: Operador, { certificacion }: VentaRechazada): Promise<string> {
    const { reloj, ajustes } = this.dependencias;
    const momento = { hoy: await reloj.hoy(operador), plazo: await ajustes.plazoDeEmision(operador) };
    return fechaDeLaSustitucion(certificacion.fechaDeEmision, momento);
  }
}
