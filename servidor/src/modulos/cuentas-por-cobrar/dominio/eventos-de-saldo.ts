import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type {
  AjusteRegistrado as DatosDeAjuste,
  DevolucionRegistrada as DatosDeDevolucion,
  MovimientoDeSaldoAFavor,
} from '../../core/contratos/cuentas-por-cobrar.contratos.js';

export class SaldoAFavorAplicado extends EventoDominio<MovimientoDeSaldoAFavor> {
  readonly nombre = 'cuentas-por-cobrar.saldo_a_favor_aplicado';
  constructor(datos: MovimientoDeSaldoAFavor) {
    super(datos);
  }
}

export class SaldoAFavorDesaplicado extends EventoDominio<MovimientoDeSaldoAFavor> {
  readonly nombre = 'cuentas-por-cobrar.saldo_a_favor_desaplicado';
  constructor(datos: MovimientoDeSaldoAFavor) {
    super(datos);
  }
}

export class AjusteRegistrado extends EventoDominio<DatosDeAjuste> {
  readonly nombre = 'cuentas-por-cobrar.ajuste_registrado';
  constructor(datos: DatosDeAjuste) {
    super(datos);
  }
}

export class AjusteAnulado extends EventoDominio<DatosDeAjuste & { fechaDeAnulacion: string }> {
  readonly nombre = 'cuentas-por-cobrar.ajuste_anulado';
  constructor(datos: DatosDeAjuste & { fechaDeAnulacion: string }) {
    super(datos);
  }
}

export class DevolucionRegistrada extends EventoDominio<DatosDeDevolucion> {
  readonly nombre = 'cuentas-por-cobrar.devolucion_registrada';
  constructor(datos: DatosDeDevolucion) {
    super(datos);
  }
}

type DatosDeDevolucionAnulada = EventosDominio['cuentas-por-cobrar.devolucion_anulada'];

export class DevolucionAnulada extends EventoDominio<DatosDeDevolucionAnulada> {
  readonly nombre = 'cuentas-por-cobrar.devolucion_anulada';
  constructor(datos: DatosDeDevolucionAnulada) {
    super(datos);
  }
}

export type DatosDeCobroAnulado = EventosDominio['cuentas-por-cobrar.cobro_anulado'];

export class CobroAnulado extends EventoDominio<DatosDeCobroAnulado> {
  readonly nombre = 'cuentas-por-cobrar.cobro_anulado';
  constructor(datos: DatosDeCobroAnulado) {
    super(datos);
  }
}
