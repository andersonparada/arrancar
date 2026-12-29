import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { PedidoDeEmision } from '../../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import {
  abonosDeLaCambiaria,
  documentoDeLaVenta,
  emitidoEn,
  LineaNoFacturable,
  lineasFacturables,
} from '../../../../dominio/documento-por-certificar.js';
import { FacturaCambiariaDeContado } from '../../../../dominio/errores-de-facturas.js';
import {
  exigirCobroDentroDelNeto,
  exigirPedidoQueSePuedaEntregar,
  lineasParaElLibro,
} from '../../../../dominio/venta-con-factura.js';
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

/**
 * Lo que se revisa antes de dar por buena una venta con certificador (concepto, retención, identificación y documento)
 * y, si ya se entregó, la solicitud de la factura. Todo en la transacción de la venta: si algo falla, no queda nada.
 */
export class CertificacionDeLaVenta {
  constructor(private readonly dependencias: DependenciasDeCertificacion) {}

  /** @throws las del Libro de ventas y Factura electrónica, LineaNoFacturable o CobroSobreElNetoDeRetencion. */
  async pedir(operador: Operador, ventaId: string): Promise<void> {
    await this.dependencias.modulos.exigirActivos(operador);
    const venta = await this.dependencias.ventas.leer(ventaId);
    exigirIdentificacion(venta.receptor, await this.dependencias.ajustes.nitEnVentasMenores(operador));
    const fecha = venta.fechaDeEntrega ?? (await this.dependencias.reloj.hoy(operador));
    await this.exigirElLibro(operador, venta, fecha);
    const pedido = await this.pedidoDe(operador, venta, fecha);
    const { ordenes } = this.dependencias;
    // Un pedido sin entregar solo se revisa: su factura se pide al entregarlo.
    if (venta.fechaDeEntrega) return ordenes.solicitarEmision(operador, pedido);
    return ordenes.revisarEmision(operador, pedido);
  }

  /** Concepto de ingreso en cada línea y, si el cliente retiene, que se pueda cobrar solo el neto. */
  private async exigirElLibro(operador: Operador, venta: VentaPorCertificar, fecha: string): Promise<void> {
    if (CAMBIARIAS.includes(venta.tipoDte) && venta.condicion === 'contado') throw new FacturaCambiariaDeContado();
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
