import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoPagable } from '../../../dominio/calculo-de-pago.js';
import { FaltaElMovimientoDelBanco, MovimientoNoSirveParaElPago } from '../../../dominio/errores-de-pagos.js';
import type { SentidoDelPago } from '../../../dominio/pago-de-documento.js';
import type { ModulosDelPago, MovimientoParaPagar, MovimientosParaPagar } from '../../puertos/puertos-de-pagos.js';

export interface PedidoDeMovimiento {
  documento: DocumentoPagable;
  movimientoId: string | null;
  sentido: SentidoDelPago;
  montoCentavos: number;
  /** Lo tomado por filas que todavía no se guardan (la vista previa de una tanda). */
  apartadoCentavos?: number;
}

const REGLAS: readonly [(m: MovimientoParaPagar) => boolean, string][] = [
  [(m) => m.anulado, 'Ese movimiento está anulado.'],
  [(m) => m.deOtroOrigen, 'Ese movimiento viene de otro registro y no puede pagar una factura.'],
  [(m) => m.repartido, 'Ese movimiento está repartido entre varios conceptos y no puede pagar una factura.'],
  [(m) => m.moneda !== 'GTQ', 'Con movimientos en otra moneda elija «No sé todavía».'],
];

interface Dependencias {
  movimientos: MovimientosParaPagar;
  modulosDelPago: ModulosDelPago;
}

/** El movimiento de Bancos con que se pagó (o se devolvió): lo bloquea y revisa que sirva y alcance. */
export class MovimientoDelPago {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws FaltaElMovimientoDelBanco, MovimientoNoSirveParaElPago. */
  async exigir(operador: Operador, pedido: PedidoDeMovimiento): Promise<MovimientoParaPagar> {
    if (pedido.movimientoId === null) throw new FaltaElMovimientoDelBanco();
    const { movimientos } = this.dependencias;
    const movimiento = await movimientos.bloquear(pedido.movimientoId);
    if (!movimiento) throw new MovimientoNoSirveParaElPago('Ese movimiento no existe o no puede ver su cuenta.');
    const razon = REGLAS.find(([falla]) => falla(movimiento))?.[1];
    if (razon) throw new MovimientoNoSirveParaElPago(razon);
    await this.exigirSinMarca(operador, movimiento);
    this.exigirSentidoYMonto(movimiento, pedido);
    if (await movimientos.ligadoFuera(operador, movimiento.movimientoId)) {
      throw new MovimientoNoSirveParaElPago('Ese movimiento ya está usado en otro módulo (cobro o costo asignado).');
    }
    return movimiento;
  }

  /** «Pago a proveedores» solo espera en Cuentas por pagar si la cuenta la usa. */
  private async exigirSinMarca(operador: Operador, { marcadoParaCuentasPorPagar }: MovimientoParaPagar) {
    if (!marcadoParaCuentasPorPagar) return;
    if ((await this.dependencias.modulosDelPago.activos(operador)).cuentasPorPagar) {
      throw new MovimientoNoSirveParaElPago('Ese movimiento está marcado para Cuentas por pagar.');
    }
  }

  private exigirSentidoYMonto(movimiento: MovimientoParaPagar, pedido: PedidoDeMovimiento) {
    const { sentido, montoCentavos, apartadoCentavos = 0 } = pedido;
    if ((movimiento.tipo === 'credito') !== (sentido === 'devolucion')) {
      const pide = sentido === 'pago' ? 'un cheque o una salida' : 'un crédito (dinero que entró)';
      throw new MovimientoNoSirveParaElPago(`Elija ${pide}.`);
    }
    if (movimiento.monto - movimiento.aplicado - apartadoCentavos < montoCentavos) {
      throw new MovimientoNoSirveParaElPago('El monto del movimiento no alcanza para esta factura.');
    }
  }
}
