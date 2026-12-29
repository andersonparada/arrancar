import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { PedidoDeEmision } from '../../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import {
  abonosDeLaCambiaria,
  documentoDeLaVenta,
  emitidoEn,
  LineaNoFacturable,
  lineasFacturables,
} from '../../../../dominio/documento-por-certificar.js';
import { CambiariaSinSaldo, FacturaCambiariaDeContado } from '../../../../dominio/errores-de-facturas.js';
import {
  exigirCobroDentroDelNeto,
  exigirPedidoQueSePuedaEntregar,
  lineasParaElLibro,
} from '../../../../dominio/venta-con-factura.js';
import { avisosDeLaFecha, exigirDentroDelPlazo } from '../../../../dominio/plazo-de-emision.js';
import { exigirIdentificacion } from '../../../../dominio/receptor-de-factura.js';
import type { ModulosDeLaCertificacion } from '../../../puertos/puertos-de-formas-con-certificador.js';
import type {
  AjustesDeFacturas,
  ClientesDeFacturas,
  EmisoresDeFacturas,
  OrdenesDeCertificacion,
  VentaPorCertificar,
  VentasPorCertificar,
} from '../../../puertos/puertos-de-certificacion-de-venta.js';
import { proponerVencimiento } from '../../../../dominio/vencimiento.js';
import type { DependenciasDeCarteraDeVenta } from '../dependencias-de-cartera-de-venta.js';

export interface DependenciasDeCertificacion {
  modulos: ModulosDeLaCertificacion;
  ventas: VentasPorCertificar;
  clientes: ClientesDeFacturas;
  emisores: EmisoresDeFacturas;
  ajustes: AjustesDeFacturas;
  ordenes: OrdenesDeCertificacion;
  cartera: DependenciasDeCarteraDeVenta;
  reloj: { hoy(operador: Operador): Promise<string> };
  ahora: () => Date;
}

/** Al volver a pedir la factura de una venta: con qué fecha y a cuál solicitud sustituye. */
export interface Reemision {
  fecha: string;
  reemplazaAId: string | null;
}

const CAMBIARIAS = ['FCAM', 'FCAP', 'FCRP', 'FCPC'];
export const RECURSO_DE_LA_SOLICITUD = 'cuentas-por-cobrar.ventas';

/** @throws LineaNoFacturable si una línea no tiene concepto de ingreso. */
function lineasConConcepto(venta: VentaPorCertificar) {
  const lineas = lineasFacturables(venta.lineas);
  const sinConcepto = lineas.find((linea) => !linea.conceptoDeIngresoId);
  if (sinConcepto) {
    throw new LineaNoFacturable(`El producto «${sinConcepto.descripcion}» no tiene concepto de ingreso: asígnele uno.`);
  }
  return lineas;
}

/** @throws FacturaCambiariaDeContado o CambiariaSinSaldo */
function exigirSaldoDeLaCambiaria({ tipoDte, condicion, totalCentavos, pagadoCentavos }: VentaPorCertificar): void {
  if (!CAMBIARIAS.includes(tipoDte)) return;
  if (condicion === 'contado') throw new FacturaCambiariaDeContado();
  if (pagadoCentavos >= totalCentavos) throw new CambiariaSinSaldo();
}

/**
 * Lo que se revisa antes de dar por buena una venta con certificador (concepto, retención, identificación y documento)
 * y, si ya se entregó, la solicitud de la factura. Todo en la transacción de la venta: si algo falla, no queda nada.
 */
export class CertificacionDeLaVenta {
  constructor(private readonly dependencias: DependenciasDeCertificacion) {}

  /**
   * @throws las del Libro de ventas y Factura electrónica, LineaNoFacturable, CobroSobreElNetoDeRetencion o
   *   FueraDelPlazoDeEmision.
   */
  async pedir(operador: Operador, ventaId: string, reemision?: Reemision): Promise<void> {
    await this.dependencias.modulos.exigirActivos(operador);
    const venta = await this.dependencias.ventas.leer(ventaId);
    exigirIdentificacion(venta.receptor, await this.dependencias.ajustes.nitEnVentasMenores(operador));
    const fecha = reemision?.fecha ?? (await this.fechaDeLaVenta(operador, venta));
    await this.exigirElLibro(operador, venta, fecha);
    const reemplazaAId = reemision?.reemplazaAId ?? null;
    const pedido = { ...(await this.pedidoDe(operador, venta, fecha)), reemplazaAId };
    const { ordenes } = this.dependencias;
    // Un pedido sin entregar solo se revisa: su factura se pide al entregarlo.
    if (venta.fechaDeEntrega) return ordenes.solicitarEmision(operador, pedido);
    return ordenes.revisarEmision(operador, pedido);
  }

  /** Lo que se dice al vender con una fecha que ya se acerca al límite. */
  async avisosDeLaFecha(operador: Operador, fecha: string): Promise<string[]> {
    const { reloj, ajustes } = this.dependencias;
    return avisosDeLaFecha(fecha, await reloj.hoy(operador), await ajustes.plazoDeEmision(operador));
  }

  /** El día de la entrega (o el de hoy en un pedido), que no puede pasar el plazo de emisión. */
  private async fechaDeLaVenta(operador: Operador, { fechaDeEntrega }: VentaPorCertificar): Promise<string> {
    const { reloj, ajustes } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    if (!fechaDeEntrega) return hoy;
    exigirDentroDelPlazo(fechaDeEntrega, hoy, await ajustes.plazoDeEmision(operador));
    return fechaDeEntrega;
  }

  /** Concepto de ingreso en cada línea y, si el cliente retiene, que se pueda cobrar solo el neto. */
  private async exigirElLibro(operador: Operador, venta: VentaPorCertificar, fecha: string): Promise<void> {
    exigirSaldoDeLaCambiaria(venta);
    const lineas = lineasConConcepto(venta);
    const { retencionesCentavos } = await this.dependencias.ordenes.revisarEnElLibro(operador, {
      ...{ fechaEmision: fecha, tipoDte: venta.tipoDte, clienteId: venta.clienteId },
      lineas: lineasParaElLibro(
        lineas,
        lineas.map((linea) => linea.totalCentavos),
      ),
    });
    exigirPedidoQueSePuedaEntregar({
      condicion: venta.condicion,
      porEntregar: !venta.fechaDeEntrega,
      retencionesEnCentavos: retencionesCentavos,
    });
    exigirCobroDentroDelNeto({
      totalEnCentavos: venta.totalCentavos,
      pagadoEnCentavos: venta.pagadoCentavos,
      retencionesEnCentavos: retencionesCentavos,
    });
  }

  private async pedidoDe(operador: Operador, venta: VentaPorCertificar, fecha: string): Promise<PedidoDeEmision> {
    const { emisores, ajustes, clientes } = this.dependencias;
    const emisor = await emisores.de(operador.empresaId, venta.localidadId);
    const ficha = venta.clienteId ? await clientes.ficha(venta.clienteId) : null;
    const documento = documentoDeLaVenta({
      tipoDte: venta.tipoDte,
      emitidoEn: emitidoEn(fecha, this.dependencias.ahora()),
      emisor: { ...emisor, regimenIva: venta.regimenIva ?? '' },
      receptor: { ...venta.receptor, correo: ficha?.correo ?? null, direccion: null },
      lineas: venta.lineas,
      abonos: await this.abonosDe(operador, venta, fecha),
    });
    return {
      ...{ recurso: RECURSO_DE_LA_SOLICITUD, documentoId: venta.ventaId, conexionId: venta.conexionId, documento },
      topeDeConsumidorFinalCentavos: await ajustes.topeDeConsumidorFinalCentavos(operador),
    };
  }

  private async abonosDe(operador: Operador, venta: VentaPorCertificar, fecha: string) {
    if (!CAMBIARIAS.includes(venta.tipoDte) || !venta.clienteId) return [];
    const { cartera } = this.dependencias;
    const { diasDeCredito } = await cartera.condiciones.de(venta.clienteId);
    const venceEl = proponerVencimiento({
      fechaEmision: fecha,
      diasDeCredito,
      mesesPorOmision: await cartera.plazo.meses(operador),
    });
    return abonosDeLaCambiaria(venta.totalCentavos - venta.pagadoCentavos, venceEl);
  }
}
