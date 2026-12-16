import '../../core/contratos/planilla.contratos.js';
import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';

type DatosDeAnticipoPagado = EventosDominio['planilla.anticipo_pagado'];
type DatosDeAnticipoAnulado = EventosDominio['planilla.anticipo_anulado'];

/** Se pagó un anticipo de salario. Se publica dentro de la transacción del pago. */
export class AnticipoPagado extends EventoDominio<DatosDeAnticipoPagado> {
  readonly nombre = 'planilla.anticipo_pagado';

  constructor(datos: DatosDeAnticipoPagado) {
    super(datos);
  }
}

/** Se anuló un anticipo de salario. */
export class AnticipoAnulado extends EventoDominio<DatosDeAnticipoAnulado> {
  readonly nombre = 'planilla.anticipo_anulado';

  constructor(datos: DatosDeAnticipoAnulado) {
    super(datos);
  }
}
