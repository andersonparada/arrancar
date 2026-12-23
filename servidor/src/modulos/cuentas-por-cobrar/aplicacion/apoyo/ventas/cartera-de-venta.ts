import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { proponerVencimiento } from '../../../dominio/vencimiento.js';
import type { ReciboDeCobroDto } from '../../dto/cobro.dto.js';
import { recibosDe } from '../pagos-en-caja/recibos-del-pago.js';
import type { DependenciasDeCarteraDeVenta } from './dependencias-de-cartera-de-venta.js';

export interface VentaPorFiar {
  ventaId: string;
  clienteId: string;
  numero: string;
  fecha: string;
  totalCentavos: number;
}

/** El cargo de una venta en la cartera: vence a los días de crédito del cliente o al plazo por omisión (§6.2). */
export async function crearCargoDeVenta(
  cartera: DependenciasDeCarteraDeVenta,
  operador: Operador,
  { fecha, ...venta }: VentaPorFiar,
): Promise<string> {
  const { diasDeCredito } = await cartera.condiciones.de(venta.clienteId);
  const vencimiento = proponerVencimiento({
    fechaEmision: fecha,
    diasDeCredito,
    mesesPorOmision: await cartera.plazo.meses(operador),
  });
  return cartera.ventas.agregarCargo({ ...venta, fechaEmision: fecha, vencimiento });
}

/** Los recibos imprimibles que nacieron de la venta. */
export async function recibosDeLaVenta(
  cartera: DependenciasDeCarteraDeVenta,
  ventaId: string,
): Promise<ReciboDeCobroDto[]> {
  return recibosDe(cartera.lecturas, await cartera.ventas.cobrosDeLaVenta(ventaId));
}
