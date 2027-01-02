import type { TipoDteDeUnaVenta } from '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { CalculoDeVenta, LineaCalculada } from './calculo-de-lineas.js';
import type { CondicionDeVenta } from './condicion-de-venta.js';
import { tipoDeIngresoDe } from './conceptos-de-la-factura.js';
import {
  CobroSobreElNetoDeRetencion,
  FacturaCambiariaDeContado,
  PedidoDeContadoConRetencion,
  TotalDeFacturaNoCuadra,
} from './errores-de-facturas.js';
import { VentaInvalida } from './errores-de-ventas.js';

const LARGO_DE_LA_DESCRIPCION = 300;

/** Las cambiarias de cada régimen son título de crédito: no existen de contado. */
/** Las facturas cambiarias dejan saldo por cobrar. */
export const esCambiaria = (tipoDte: TipoDteDeUnaVenta): boolean => CAMBIARIAS.includes(tipoDte);

const CAMBIARIAS: readonly TipoDteDeUnaVenta[] = ['FCAM', 'FCAP', 'FCRP', 'FCPC'];

export interface ReglasDeLaFactura {
  tipoDte: TipoDteDeUnaVenta;
  condicion: CondicionDeVenta;
  totalEscritoEnCentavos: number;
}

/**
 * Lo que debe cumplir la venta que copia una factura ya emitida.
 * @throws TotalDeFacturaNoCuadra, FacturaCambiariaDeContado o VentaInvalida si lleva un combo.
 */
export function exigirReglasDeLaFactura(calculo: CalculoDeVenta, reglas: ReglasDeLaFactura): void {
  if (CAMBIARIAS.includes(reglas.tipoDte) && reglas.condicion === 'contado') throw new FacturaCambiariaDeContado();
  if (calculo.lineas.some((linea) => linea.tipo === 'combo')) {
    throw new VentaInvalida('Un combo no se registra con factura: escriba sus productos uno por uno.');
  }
  if (calculo.totalEnCentavos !== reglas.totalEscritoEnCentavos) {
    throw new TotalDeFacturaNoCuadra(reglas.totalEscritoEnCentavos, calculo.totalEnCentavos);
  }
}

/** Una línea del libro por cada línea de la venta, con el concepto de ingreso de su producto. */
export function lineasParaElLibro(
  lineas: readonly (Pick<LineaCalculada, 'conceptoDeIngresoId' | 'descripcion'> & {
    tipo: string;
    claseFiscal: LineaCalculada['claseFiscal'];
  })[],
  totales: readonly number[],
) {
  return lineas.map((linea, posicion) => {
    if (!linea.conceptoDeIngresoId) {
      throw new VentaInvalida(
        `El producto «${linea.descripcion}» no tiene concepto de ingreso: asígneselo en Productos o pida al dueño que lo haga.`,
      );
    }
    return {
      conceptoDeIngresoId: linea.conceptoDeIngresoId,
      descripcion: linea.descripcion.slice(0, LARGO_DE_LA_DESCRIPCION),
      totalCentavos: totales[posicion]!,
      claseFiscal: linea.claseFiscal,
      tipo: tipoDeIngresoDe(linea.tipo),
    };
  });
}

/** Quien le retiene al vendedor no paga el total: lo cobrado al vender no pasa del neto. */
export function exigirCobroDentroDelNeto(cobro: {
  totalEnCentavos: number;
  pagadoEnCentavos: number;
  retencionesEnCentavos: number;
}): void {
  const { totalEnCentavos, pagadoEnCentavos, retencionesEnCentavos } = cobro;
  const neto = totalEnCentavos - retencionesEnCentavos;
  if (retencionesEnCentavos > 0 && pagadoEnCentavos > neto) throw new CobroSobreElNetoDeRetencion(neto);
}

/**
 * Un pedido de contado obliga a cobrar al entregar todo lo que falta: a quien retiene nunca se le podría entregar, así
 * que se rechaza al tomarlo.
 */
export function exigirPedidoQueSePuedaEntregar(pedido: {
  condicion: CondicionDeVenta;
  porEntregar: boolean;
  retencionesEnCentavos: number;
}): void {
  const { condicion, porEntregar, retencionesEnCentavos } = pedido;
  if (porEntregar && condicion === 'contado' && retencionesEnCentavos > 0) throw new PedidoDeContadoConRetencion();
}
