import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { FuncionApagada } from './errores-de-ventas.js';

/** La venta a crédito, mixta o el pedido no cumplen lo que su condición pide (cliente, pagos o forma). */
export class CondicionDeVentaInvalida extends DatoInvalido {
  readonly codigo = 'condicion_de_venta_invalida';
}

/** El crédito y la cartera son funciones que cada empresa enciende (§24.3). */
export class CreditoNoDisponible extends FuncionApagada {
  override readonly codigo: string = 'credito_no_disponible';
}

/** La venta deja al cliente por encima de su límite y la empresa bloquea o pide la autorización (VJ-P7). */
export class LimiteDeCreditoExcedido extends ReglaDeNegocioInfringida {
  readonly codigo = 'limite_de_credito_excedido';
}

/** En la caja directa no se guarda dinero de un pedido ni el pago inicial de una venta mixta: se cobra desde Cobros. */
export class PagoInicialSinCaja extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_inicial_sin_caja';
}

/** El pedido ya se entregó o la venta no es un pedido. */
export class PedidoNoEntregable extends ReglaDeNegocioInfringida {
  readonly codigo = 'pedido_no_entregable';
}

/** La venta tiene abonos o movimientos posteriores: primero se anulan sus recibos (§11.2). */
export class VentaConAbonos extends ReglaDeNegocioInfringida {
  readonly codigo = 'venta_con_abonos';
}

/** Con la cartera apagada no se anula una venta que dejó deuda o anticipo: la deuda no puede quedar viva (S-21). */
export class RequiereCuentasPorCobrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'requiere_cuentas_por_cobrar';
}

/** El recibo del pago inicial de una venta no se anula solo: se anula la venta. */
export class ReciboDeUnaVenta extends ReglaDeNegocioInfringida {
  readonly codigo = 'recibo_de_una_venta';
}

/** El recibo ya está anulado. */
export class ReciboYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'recibo_ya_anulado';
}

/** El dinero de un turno cerrado sale por un turno abierto de la misma caja. */
export class TurnoDeDevolucionRequerido extends ReglaDeNegocioInfringida {
  readonly codigo = 'turno_de_devolucion_requerido';
}

/** Un cobro de oficina (fuera de la caja) todavía no se anula desde aquí. */
export class ReciboSinCaja extends ReglaDeNegocioInfringida {
  readonly codigo = 'recibo_sin_caja';
}
