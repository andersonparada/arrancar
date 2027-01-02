/**
 * Lo propio de registrar la factura de ventas ya anotadas sin factura, sin Vue: no lleva renglones ni pago, porque eso
 * ya quedó anotado (VCJ-9).
 */
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import {
  montoDe,
  nombreDelMes,
  sumaElegida,
  type RespuestaSobreLasVentas,
  type VentaPorLigar,
  type VentasPorLigar,
} from '@/modulos/core/utilidades/ventas-anotadas';
import type { TipoDeFactura, VentaConFacturaPedida } from '../../servicios/tipos-de-venta-con-factura';
import { problemaDeLosDatos, type FacturaEnEdicion } from './edicion-de-factura';

export interface DondeSeRegistra {
  cajaId: string;
  clienteId: string;
  claveDeIdempotencia: string;
  tipoConfirmado: boolean;
}

export function facturaDeVentasAnotadas(
  factura: FacturaEnEdicion,
  donde: DondeSeRegistra,
  respuesta: RespuestaSobreLasVentas,
): VentaConFacturaPedida {
  return {
    ...donde,
    tipoDte: factura.tipoDte as TipoDeFactura,
    serie: factura.serie.trim(),
    numero: factura.numero.trim(),
    autorizacion: factura.autorizacion.trim(),
    fechaDeEmision: factura.fechaDeEmision,
    total: sinMiles(factura.total).trim(),
    localidadId: factura.localidadId ?? '',
    condicion: 'contado',
    lineas: [],
    pagos: [],
    ...respuesta,
  };
}

/** Lo que falta para poder elegir las ventas de la factura: sus datos, no sus renglones. */
export function faltaParaElegirVentas(factura: FacturaEnEdicion, cajaId: string | null): string | null {
  return problemaDeLosDatos(factura) ?? (cajaId ? null : 'Elija la caja.');
}

/** Las ventas elegidas desde el aviso, que esperan a que se registre su factura. */
export interface VentasElegidas {
  respuesta: RespuestaSobreLasVentas;
  /** La lista de donde salieron, para volver a abrirla si el servidor las rechaza. */
  halladas: VentasPorLigar;
  ids: string[];
}

export const ventasDe = ({ halladas, ids }: VentasElegidas): VentaPorLigar[] =>
  halladas.ventas.filter((venta) => ids.includes(venta.ventaId));

const enLista = (textos: string[]): string =>
  textos.length < 2 ? textos.join('') : `${textos.slice(0, -1).join(', ')} y ${textos.at(-1)}`;

/** Lo que va a pasar, para confirmar antes de registrar la factura de las ventas elegidas. */
export function resumenDeLasElegidas(factura: FacturaEnEdicion, cliente: string, elegidas: VentasElegidas): string {
  const ventas = ventasDe(elegidas);
  const una = ventas.length === 1;
  const numeros = `${una ? 'la venta' : 'las ventas'} n.º ${enLista(ventas.map(({ numero }) => numero))}`;
  const total = montoDe(sumaElegida(elegidas.halladas.ventas, elegidas.ids));
  const { fechaDelImpuesto } = elegidas.respuesta;
  return [
    `Se registrará la factura ${factura.serie.trim()}-${factura.numero.trim()} de ${cliente} por ${total}, de ${numeros}.`,
    `No se vuelve a vender, cobrar ni sacar de bodega: ${una ? 'a la venta' : 'a las ventas'} solo se le anota su factura.`,
    ...(fechaDelImpuesto ? [`El IVA y el ISR quedan en ${nombreDelMes(fechaDelImpuesto.slice(0, 7))}.`] : []),
  ].join(' ');
}
