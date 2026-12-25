import '../../../core/contratos/planilla-retenciones.contratos.js';
import { EventoDominio } from '../../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../../core/eventos/bus-eventos.js';

type DatosDePago = EventosDominio['planilla.retencion_pagada'];
type DatosDeAnulacion = EventosDominio['planilla.pago_de_retencion_anulado'];

/** Se pagó a un tercero lo retenido. Se publica dentro de la transacción del pago. */
export class RetencionPagada extends EventoDominio<DatosDePago> {
  readonly nombre = 'planilla.retencion_pagada';

  constructor(datos: DatosDePago) {
    super(datos);
  }
}

/** Se anuló un pago de lo retenido. */
export class PagoDeRetencionAnulado extends EventoDominio<DatosDeAnulacion> {
  readonly nombre = 'planilla.pago_de_retencion_anulado';

  constructor(datos: DatosDeAnulacion) {
    super(datos);
  }
}
