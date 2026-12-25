import '../../../core/contratos/planilla.contratos.js';
import { EventoDominio } from '../../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../../core/eventos/bus-eventos.js';

type DatosDePagoRegistrado = EventosDominio['planilla.pago_registrado'];
type DatosDePagoAnulado = EventosDominio['planilla.pago_anulado'];
type DatosDeRetiroAbierto = EventosDominio['planilla.retiro_abierto'];
type DatosDeRetiroLiquidado = EventosDominio['planilla.retiro_liquidado'];
type DatosDeRetiroAnulado = EventosDominio['planilla.retiro_anulado'];

/** Se pagaron recibos. Se publica dentro de la transacción del pago. */
export class PagoRegistrado extends EventoDominio<DatosDePagoRegistrado> {
  readonly nombre = 'planilla.pago_registrado';

  constructor(datos: DatosDePagoRegistrado) {
    super(datos);
  }
}

/** Se anuló un pago. */
export class PagoAnulado extends EventoDominio<DatosDePagoAnulado> {
  readonly nombre = 'planilla.pago_anulado';

  constructor(datos: DatosDePagoAnulado) {
    super(datos);
  }
}

/** Una persona salió de un pago sin banco porque no recibió su dinero. */
export class EntregaDePagoDeshecha extends EventoDominio<EventosDominio['planilla.entrega_de_pago_deshecha']> {
  readonly nombre = 'planilla.entrega_de_pago_deshecha';

  constructor(datos: EventosDominio['planilla.entrega_de_pago_deshecha']) {
    super(datos);
  }
}

/** Se sacó efectivo del banco para pagar planilla. */
export class RetiroAbierto extends EventoDominio<DatosDeRetiroAbierto> {
  readonly nombre = 'planilla.retiro_abierto';

  constructor(datos: DatosDeRetiroAbierto) {
    super(datos);
  }
}

/** Se liquidó un retiro: lo que sobró se devolvió o quedó como faltante. */
export class RetiroLiquidado extends EventoDominio<DatosDeRetiroLiquidado> {
  readonly nombre = 'planilla.retiro_liquidado';

  constructor(datos: DatosDeRetiroLiquidado) {
    super(datos);
  }
}

/** Se anuló un retiro sin pagos. */
export class RetiroAnulado extends EventoDominio<DatosDeRetiroAnulado> {
  readonly nombre = 'planilla.retiro_anulado';

  constructor(datos: DatosDeRetiroAnulado) {
    super(datos);
  }
}
