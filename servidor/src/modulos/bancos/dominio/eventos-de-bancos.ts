import type { DatosDePartidaDeAperturaAnulada } from '../../core/contratos/bancos.contratos.js';
import type {
  DatosDeChequePosfechadoAnulado,
  DatosDeMovimientoAnulado,
  DatosDeMovimientoCorregido,
  DatosDeMovimientoEliminado,
  DatosDeMovimientoReclasificado,
  DatosDeMovimientoRegistrado,
  DatosDeTransferenciaAnulada,
  DatosDeTransferenciaRegistrada,
} from '../../core/contratos/bancos-movimientos.contratos.js';
import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';

/** Una partida de la carga inicial se anuló con su inverso; se publica al confirmar (§2.5 y §7.4 del diseño). */
export class PartidaDeAperturaAnulada extends EventoDominio<DatosDePartidaDeAperturaAnulada> {
  readonly nombre = 'bancos.partida_de_apertura_anulada';

  constructor(datos: DatosDePartidaDeAperturaAnulada) {
    super(datos);
  }
}

/** Una nota o un cheque sin origen quedó registrado. */
export class MovimientoRegistrado extends EventoDominio<DatosDeMovimientoRegistrado> {
  readonly nombre = 'bancos.movimiento_registrado';

  constructor(datos: DatosDeMovimientoRegistrado) {
    super(datos);
  }
}

/** Se registró una transferencia entre cuentas propias. */
export class TransferenciaRegistrada extends EventoDominio<DatosDeTransferenciaRegistrada> {
  readonly nombre = 'bancos.transferencia_registrada';

  constructor(datos: DatosDeTransferenciaRegistrada) {
    super(datos);
  }
}

/** Se anuló un movimiento sin origen, con o sin inverso. */
export class MovimientoAnulado extends EventoDominio<DatosDeMovimientoAnulado> {
  readonly nombre = 'bancos.movimiento_anulado';

  constructor(datos: DatosDeMovimientoAnulado) {
    super(datos);
  }
}

/** Se anuló un cheque posfechado de la carga inicial que no es de ningún módulo. */
export class ChequePosfechadoAnulado extends EventoDominio<DatosDeChequePosfechadoAnulado> {
  readonly nombre = 'bancos.cheque_posfechado_anulado';

  constructor(datos: DatosDeChequePosfechadoAnulado) {
    super(datos);
  }
}

/** Se anuló una transferencia (siempre con sus dos inversos). */
export class TransferenciaAnulada extends EventoDominio<DatosDeTransferenciaAnulada> {
  readonly nombre = 'bancos.transferencia_anulada';

  constructor(datos: DatosDeTransferenciaAnulada) {
    super(datos);
  }
}

/** Se eliminó una nota limpia, se blanqueó un cheque o se eliminó la transferencia de la nota. */
export class MovimientoEliminado extends EventoDominio<DatosDeMovimientoEliminado> {
  readonly nombre = 'bancos.movimiento_eliminado';

  constructor(datos: DatosDeMovimientoEliminado) {
    super(datos);
  }
}

/** Cambió el monto, la fecha u otro dato de una nota sin origen. */
export class MovimientoCorregido extends EventoDominio<DatosDeMovimientoCorregido> {
  readonly nombre = 'bancos.movimiento_corregido';

  constructor(datos: DatosDeMovimientoCorregido) {
    super(datos);
  }
}

/** Cambió el concepto o el desglose de un movimiento sin origen. */
export class MovimientoReclasificado extends EventoDominio<DatosDeMovimientoReclasificado> {
  readonly nombre = 'bancos.movimiento_reclasificado';

  constructor(datos: DatosDeMovimientoReclasificado) {
    super(datos);
  }
}
