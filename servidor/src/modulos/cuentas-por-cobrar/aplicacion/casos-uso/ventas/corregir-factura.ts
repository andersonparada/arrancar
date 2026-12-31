import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  avisosDeCambioDeMes,
  fechaDeLaReemision,
  motivoDeLaReemision,
  receptorCorregido,
  type VentaPorReemitir,
} from '../../../dominio/reemision-de-factura.js';
import type { CertificacionDeLaVenta } from '../../apoyo/ventas/certificador/certificacion-de-la-venta.js';
import { revisarMesDelImpuesto, type DependenciasDelMes } from '../../apoyo/ventas/rechazada/mes-del-impuesto.js';
import { recibosDeLaVenta } from '../../apoyo/ventas/cartera-de-venta.js';
import type { DependenciasDeCarteraDeVenta } from '../../apoyo/ventas/dependencias-de-cartera-de-venta.js';
import { RECURSO_DE_VENTAS } from '../../apoyo/ventas/dependencias-de-ventas.js';
import { exigirQuienVende } from '../../apoyo/ventas/exigir-quien-vende.js';
import type { SolicitudDeCorreccionDeFactura } from '../../dto/venta-con-certificador.dto.js';
import type { VentaDto } from '../../dto/venta.dto.js';
import type { ReceptorDeLaVenta } from '../../../dominio/receptor-de-factura.js';
import { CasoDeUsoConFuncion, segunLaOperacion, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { AjustesDeFacturas, SolicitudesDeLaVenta } from '../../puertos/puertos-de-certificacion-de-venta.js';
import type { ModulosDeLaCertificacion } from '../../puertos/puertos-de-formas-con-certificador.js';
import type { VentasQueSeReemiten } from '../../puertos/puertos-de-venta-certificada.js';
import type { ConsultasDeVentas } from '../../puertos/puertos-de-ventas.js';

/** El receptor y el estado fiscal que la corrección va a sobrescribir y que la venta, como se lee, no trae. */
const comoSePidio = ({ estadoFiscal, receptor }: VentaPorReemitir) => ({ estadoFiscal, receptor });

export interface DependenciasDeCorregirFactura {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  reloj: { hoy(operador: Operador): Promise<string> };
  modulos: ModulosDeLaCertificacion;
  ventas: VentasQueSeReemiten;
  consultas: ConsultasDeVentas;
  cartera: DependenciasDeCarteraDeVenta;
  ajustes: AjustesDeFacturas;
  solicitudes: SolicitudesDeLaVenta;
  certificacion: CertificacionDeLaVenta;
  mes: DependenciasDelMes;
}

/**
 * Vuelve a pedir la factura de una venta sin certificar: corrige a nombre de quién sale y, pasado el plazo, la emite
 * con la fecha de hoy (§8.2 y §8.3). El producto, el monto y el deudor no se corrigen aquí: se anula y se vende de
 * nuevo. Todo en una transacción: si la factura nueva no se puede pedir, la venta queda como estaba.
 */
export class CorregirFactura extends CasoDeUsoConFuncion<SolicitudDeCorreccionDeFactura, VentaDto> {
  readonly requisito = segunLaOperacion('Vuelve a pedir la factura de una venta ya hecha: no mueve caja ni cartera.');

  constructor(private readonly dependencias: DependenciasDeCorregirFactura) {
    super(dependencias.guardia);
  }

  protected override async antesDeAbrir(operador: Operador): Promise<void> {
    exigirQuienVende(operador);
  }

  /**
   * @throws RecursoNoEncontrado, VentaYaAnulada, FacturaNoCorregible, VentaInvalida, SolicitudEnCurso y las de pedir una
   *   factura (receptor, régimen, catálogo).
   */
  protected async correr(operador: Operador, solicitud: SolicitudDeCorreccionDeFactura): Promise<VentaDto> {
    const { modulos, ventas, consultas } = this.dependencias;
    await modulos.exigirActivos(operador);
    const venta = await ventas.tomarParaReemitir(solicitud.ventaId);
    if (!venta) throw new RecursoNoEncontrado('La venta');
    const fecha = await this.fechaDe(operador, venta, solicitud);
    const receptor = solicitud.receptor ? receptorCorregido(solicitud.receptor, venta) : null;
    const anterior = { ...(await consultas.obtener(solicitud.ventaId)), ...comoSePidio(venta) };
    const motivo = motivoDeLaReemision(venta.receptor, receptor, solicitud);
    // Con la fecha de hoy en otro mes rige la misma regla que con la rechazada por la SAT.
    if (solicitud.conFechaDeHoy) await this.revisarElMes(operador, solicitud.ventaId, fecha);
    await this.pedirDeNuevo(operador, solicitud.ventaId, { fecha, receptor });
    await this.auditar(solicitud.ventaId, motivo, anterior);
    return this.responder(solicitud.ventaId, avisosDeCambioDeMes(venta.fechaDeEntrega!, fecha));
  }

  private async revisarElMes(operador: Operador, ventaId: string, fechaDeEmision: string): Promise<void> {
    const pedido = { ventaId, fechaDeEmision, documentoDeLibroId: null };
    await revisarMesDelImpuesto(this.dependencias.mes, operador, pedido);
  }

  private async fechaDe(operador: Operador, venta: VentaPorReemitir, solicitud: SolicitudDeCorreccionDeFactura) {
    const { reloj, ajustes } = this.dependencias;
    const momento = { hoy: await reloj.hoy(operador), plazo: await ajustes.plazoDeEmision(operador) };
    return fechaDeLaReemision(venta, solicitud, momento);
  }

  /** Primero se deja atrás la solicitud anterior: un documento solo tiene una viva. */
  private async pedirDeNuevo(
    operador: Operador,
    ventaId: string,
    { fecha, receptor }: { fecha: string; receptor: ReceptorDeLaVenta | null },
  ): Promise<void> {
    const { solicitudes, ventas, certificacion } = this.dependencias;
    const reemplazaAId = await solicitudes.cerrar(operador, ventaId);
    await ventas.volverAPorCertificar(ventaId, receptor);
    await certificacion.pedir(operador, ventaId, { fecha, reemplazaAId });
  }

  private auditar(ventaId: string, motivo: string, anterior: VentaDto): Promise<void> {
    return this.dependencias.auditoria.registrar({
      ...{ recurso: RECURSO_DE_VENTAS, registroId: ventaId, accion: 'corregir', motivo, anterior },
    });
  }

  private async responder(ventaId: string, avisos: string[]): Promise<VentaDto> {
    const venta = await this.dependencias.consultas.obtener(ventaId);
    return { ...venta, recibos: await recibosDeLaVenta(this.dependencias.cartera, ventaId), avisos };
  }
}
