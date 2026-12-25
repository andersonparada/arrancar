import '../../../core/contratos/planilla.contratos.js';
import { EventoDominio } from '../../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../../core/eventos/bus-eventos.js';

type DatosDeDeclaracionPagada = EventosDominio['planilla.declaracion_pagada'];
type DatosDePagoDeDeclaracionAnulado = EventosDominio['planilla.pago_de_declaracion_anulado'];
type DatosDeAjusteRegistrado = EventosDominio['planilla.ajuste_minimo_registrado'];
type DatosDeAjusteAnulado = EventosDominio['planilla.ajuste_minimo_anulado'];
type DatosDeIsrPagado = EventosDominio['planilla.isr_retenido_pagado'];
type DatosDePagoDeIsrAnulado = EventosDominio['planilla.pago_de_isr_anulado'];

/** Se pagaron las cuotas del IGSS, el IRTRA y el INTECAP de un mes. */
export class DeclaracionPagada extends EventoDominio<DatosDeDeclaracionPagada> {
  readonly nombre = 'planilla.declaracion_pagada';

  constructor(datos: DatosDeDeclaracionPagada) {
    super(datos);
  }
}

/** Se anuló una declaración pagada: su movimiento de Bancos se anuló con ella. */
export class PagoDeDeclaracionAnulado extends EventoDominio<DatosDePagoDeDeclaracionAnulado> {
  readonly nombre = 'planilla.pago_de_declaracion_anulado';

  constructor(datos: DatosDePagoDeDeclaracionAnulado) {
    super(datos);
  }
}

/** Se presentó una declaración con ajuste a la cuota mínima del patrono. */
export class AjusteMinimoRegistrado extends EventoDominio<DatosDeAjusteRegistrado> {
  readonly nombre = 'planilla.ajuste_minimo_registrado';

  constructor(datos: DatosDeAjusteRegistrado) {
    super(datos);
  }
}

/** Se anuló una declaración que tenía ajuste a la cuota mínima. */
export class AjusteMinimoAnulado extends EventoDominio<DatosDeAjusteAnulado> {
  readonly nombre = 'planilla.ajuste_minimo_anulado';

  constructor(datos: DatosDeAjusteAnulado) {
    super(datos);
  }
}

/** Se pagó a la SAT el ISR retenido de un mes. */
export class IsrRetenidoPagado extends EventoDominio<DatosDeIsrPagado> {
  readonly nombre = 'planilla.isr_retenido_pagado';

  constructor(datos: DatosDeIsrPagado) {
    super(datos);
  }
}

/** Se anuló el pago del ISR retenido de un mes. */
export class PagoDeIsrAnulado extends EventoDominio<DatosDePagoDeIsrAnulado> {
  readonly nombre = 'planilla.pago_de_isr_anulado';

  constructor(datos: DatosDePagoDeIsrAnulado) {
    super(datos);
  }
}
