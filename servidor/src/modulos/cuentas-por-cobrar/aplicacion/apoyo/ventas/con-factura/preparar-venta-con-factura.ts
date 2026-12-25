import { AccesoDenegado } from '../../../../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../../../../core/compartido/dominio/centavos.js';
import { CreditoNoDisponible } from '../../../../dominio/errores-de-credito.js';
import { VentaInvalida } from '../../../../dominio/errores-de-ventas.js';
import { fechaDeVenta } from '../../../../dominio/motivo-y-fecha-de-venta.js';
import { exigirReglasDeLaFactura } from '../../../../dominio/venta-con-factura.js';
import type { SolicitudDeVentaConFactura } from '../../../dto/venta-con-factura.dto.js';
import { exigirDesdeElInicio } from '../../fecha-desde-el-inicio.js';
import { calcularLineas } from '../calculo-de-la-venta.js';
import type { ResolutorDeCondicion } from '../condiciones-de-la-venta.js';
import type { DependenciasDeVentas } from '../dependencias-de-ventas.js';
import { funcionesParaVender, turnoParaVender } from '../funciones-y-turno.js';
import type { ResolutorDeCobroDirecto } from '../resolutor-de-cobro-directo.js';
import { claseParaElInicio } from '../venta-desde-el-inicio.js';
import type { EntradaDeVenta, VentaPreparada } from '../venta-preparada.js';

/** Lo preparado, a falta de la forma interna, que sale del tipo de factura y la localidad. */
export type PreparacionConFactura = Omit<VentaPreparada, 'forma'>;

export interface VentaConFacturaPorPreparar {
  entrada: EntradaDeVenta;
  factura: SolicitudDeVentaConFactura;
}

/** Revisa y calcula la venta que copia una factura: los precios son los que ella dice y deben sumar su total. */
export class PrepararVentaConFactura {
  constructor(
    private readonly dependencias: DependenciasDeVentas,
    private readonly resolutores: { cobrosDirectos: ResolutorDeCobroDirecto; condiciones: ResolutorDeCondicion },
  ) {}

  /** @throws CreditoNoDisponible si la cartera está apagada, y las reglas de la factura, la fecha y el crédito. */
  async preparar({ entrada, factura }: VentaConFacturaPorPreparar): Promise<PreparacionConFactura> {
    const { caja } = entrada;
    const { paraVender } = this.dependencias;
    const funciones = await this.funcionesDe(entrada);
    const turnoId = await turnoParaVender(paraVender, caja);
    const { calculo, sinExistencia, loteVencido } = await this.calculoDe({ entrada, factura }, funciones);
    const fecha = await this.fechaDe(entrada);
    const cliente = await this.clienteDe(factura.clienteId);
    const condiciones = await this.resolutores.condiciones.resolver({
      ...{ entrada, calculo, funciones, forma: { admiteCredito: true }, inscrita: true, fecha: fecha.fecha },
      clienteId: cliente.id,
    });
    return {
      ...{ caja, turnoId, calculo, sinExistencia, loteVencido, fecha, cliente },
      ...condiciones,
      retrofecha: null,
      motivo: { motivo: null, texto: null },
      inscrita: await this.exigirInscrita(entrada),
      fiscal: await paraVender.fotoFiscalDeLaEmpresa(entrada.operador.empresaId, fecha.fecha),
      descuentoAutorizado: null,
      cobroDirecto: await this.cobroDirectoDe(entrada, condiciones.pagadoEnCentavos, fecha.fecha),
    };
  }

  private async funcionesDe({ caja, solicitud }: EntradaDeVenta) {
    const funciones = await funcionesParaVender(this.dependencias.paraVender, caja, solicitud);
    if (!funciones.cartera) throw new CreditoNoDisponible('La cartera está apagada para esta empresa.');
    return funciones;
  }

  private async calculoDe(
    { entrada, factura }: VentaConFacturaPorPreparar,
    funciones: Parameters<typeof calcularLineas>[1]['funciones'],
  ) {
    const { operador, solicitud } = entrada;
    const pedido = { operador, funciones, lineas: solicitud.lineas, fecha: solicitud.fecha, precioEscrito: true };
    const calculado = await calcularLineas(this.dependencias, pedido);
    exigirReglasDeLaFactura(calculado.calculo, {
      tipoDte: factura.tipoDte,
      condicion: factura.condicion,
      totalEscritoEnCentavos: aCentavos(factura.total),
    });
    return calculado;
  }

  /** La de emisión, nunca futura ni anterior al inicio; no pide el permiso de retrofechar: la factura ya la dice. */
  private async fechaDe({ operador, solicitud }: EntradaDeVenta) {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = fechaDeVenta({ hoy, pedida: solicitud.fecha });
    const venta = { clase: claseParaElInicio(solicitud)!, hoy };
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha: fecha.fecha, venta });
    return fecha;
  }

  private async clienteDe(clienteId: string): Promise<{ id: string; nombre: string }> {
    const cliente = await this.dependencias.paraVender.cliente(clienteId);
    if (!cliente) throw new VentaInvalida('El cliente elegido no existe.');
    return { id: clienteId, nombre: cliente.nombre };
  }

  private async exigirInscrita({ operador }: EntradaDeVenta): Promise<boolean> {
    if (!(await this.dependencias.paraVender.estaInscrita(operador.empresaId))) {
      throw new AccesoDenegado('Registre el NIT y el régimen de la empresa antes de vender con factura.');
    }
    return true;
  }

  private cobroDirectoDe({ operador, solicitud, caja }: EntradaDeVenta, recibido: number, fecha: string) {
    if (!caja.esDirecta || recibido === 0) return Promise.resolve(null);
    return this.resolutores.cobrosDirectos.resolver({
      ...{ operador, fecha, cajaId: solicitud.cajaId, referencia: solicitud.claveDeIdempotencia },
      pagos: solicitud.pagos,
      montoEnCentavos: recibido,
      autorizacionId: solicitud.autorizacionDeCobroDirectoId,
    });
  }
}
