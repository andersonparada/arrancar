import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { normalizarNit } from '../../core/compartido/dominio/objetos-valor/nit.js';
import { VentaInvalida, VentaYaAnulada } from './errores-de-ventas.js';
import { pasoElPlazo, type PlazoDeEmision } from './plazo-de-emision.js';
import { NOMBRE_DEL_CONSUMIDOR_FINAL, type ReceptorDeLaVenta } from './receptor-de-factura.js';

export class FacturaNoCorregible extends ReglaDeNegocioInfringida {
  readonly codigo = 'factura_no_corregible';
}

export interface VentaPorReemitir {
  estado: 'vigente' | 'anulada';
  estadoFiscal: string;
  /** Nula en un pedido sin entregar. */
  fechaDeEntrega: string | null;
}

export interface PedidoDeReemision {
  /** La emite con la fecha de hoy en vez de la de la venta. */
  conFechaDeHoy: boolean;
}

interface Momento {
  hoy: string;
  plazo: PlazoDeEmision;
}

function exigirSinFactura({ estado, estadoFiscal }: VentaPorReemitir, { conFechaDeHoy }: PedidoDeReemision): void {
  if (estado === 'anulada') throw new VentaYaAnulada('La venta ya está anulada.');
  if (estadoFiscal === 'rechazado') return;
  if (estadoFiscal !== 'por_certificar') {
    throw new FacturaNoCorregible('Solo se corrige la factura que el certificador rechazó o que aún no ha salido.');
  }
  if (!conFechaDeHoy) {
    throw new FacturaNoCorregible('Esa factura no está rechazada: espere la respuesta del certificador.');
  }
}

/**
 * La fecha con que se vuelve a pedir la factura (§8.2 y §8.3). La de hoy solo se ofrece pasado el plazo, y entonces es
 * la única.
 * @throws VentaYaAnulada o FacturaNoCorregible.
 */
export function fechaDeLaReemision(
  venta: VentaPorReemitir,
  pedido: PedidoDeReemision,
  { hoy, plazo }: Momento,
): string {
  exigirSinFactura(venta, pedido);
  const { fechaDeEntrega } = venta;
  if (!fechaDeEntrega) throw new FacturaNoCorregible('El pedido se factura al entregarlo.');
  const pasado = pasoElPlazo(fechaDeEntrega, hoy, plazo);
  if (pedido.conFechaDeHoy && !pasado) {
    throw new FacturaNoCorregible(
      `Con la fecha de hoy solo se emite pasados ${plazo.diasMaximos} días: corríjala con la fecha de la venta.`,
    );
  }
  if (!pedido.conFechaDeHoy && pasado) {
    throw new FacturaNoCorregible(
      `Pasaron más de ${plazo.diasMaximos} días desde la venta: emítala con la fecha de hoy.`,
    );
  }
  return pedido.conFechaDeHoy ? hoy : fechaDeEntrega;
}

export const avisosDeCambioDeMes = (fechaDeEntrega: string, fechaDeEmision: string): string[] =>
  fechaDeEntrega.slice(0, 7) === fechaDeEmision.slice(0, 7)
    ? []
    : [
        'La factura sale en un mes distinto al de la venta: en el Libro de ventas y en el IVA queda en el de la factura.',
      ];

export interface ReceptorPedido {
  clase: ReceptorDeLaVenta['clase'];
  identificacion?: string | null | undefined;
  nombre?: string | null | undefined;
}

const identificacionDe = ({ clase, identificacion }: ReceptorPedido): string => {
  if (clase === 'cf') return 'CF';
  const texto = identificacion?.trim() ?? '';
  return clase === 'nit' && texto ? normalizarNit(texto) : texto.replace(/[\s-]/g, '');
};

/**
 * A nombre de quién sale la factura corregida. No cambia el cliente de la cartera: quien debe sigue siendo el mismo.
 * @throws VentaInvalida si falta la identificación o el nombre.
 */
export function receptorCorregido(pedido: ReceptorPedido): ReceptorDeLaVenta {
  const identificacion = identificacionDe(pedido);
  const esCf = pedido.clase === 'cf';
  const nombre = pedido.nombre?.trim() || (esCf ? NOMBRE_DEL_CONSUMIDOR_FINAL : '');
  if (!identificacion || (!esCf && identificacion === 'CF')) {
    throw new VentaInvalida('Escriba el NIT o el CUI de quien recibe la factura.');
  }
  if (!nombre) throw new VentaInvalida('Escriba el nombre de quien recibe la factura.');
  return { clase: pedido.clase, identificacion, nombre };
}
