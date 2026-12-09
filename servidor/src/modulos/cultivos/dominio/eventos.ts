import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import '../../core/contratos/cultivos.contratos.js';

export type DatosDeJornalesDevengados = EventosDominio['cultivos.jornales_devengados'];

/** Una labor devengó jornales (lo escuchará Contabilidad en CU-CT). */
export class JornalesDevengados extends EventoDominio<DatosDeJornalesDevengados> {
  readonly nombre = 'cultivos.jornales_devengados';

  constructor(datos: DatosDeJornalesDevengados) {
    super(datos);
  }
}

export type DatosDeJornalesAnulados = EventosDominio['cultivos.jornales_anulados'];

/** Se anuló una labor: compensa a `JornalesDevengados`. */
export class JornalesAnulados extends EventoDominio<DatosDeJornalesAnulados> {
  readonly nombre = 'cultivos.jornales_anulados';

  constructor(datos: DatosDeJornalesAnulados) {
    super(datos);
  }
}

export type DatosDeCostoAsignado = EventosDominio['cultivos.costo_asignado'];

/** Un costo del libro o de Bancos se asignó a un ciclo o a la bolsa (lo escuchará Contabilidad en CU-CT). */
export class CostoAsignado extends EventoDominio<DatosDeCostoAsignado> {
  readonly nombre = 'cultivos.costo_asignado';

  constructor(datos: DatosDeCostoAsignado) {
    super(datos);
  }
}

/** Se anuló una asignación: compensa a `CostoAsignado`. */
export class AsignacionAnulada extends EventoDominio<DatosDeCostoAsignado> {
  readonly nombre = 'cultivos.asignacion_anulada';

  constructor(datos: DatosDeCostoAsignado) {
    super(datos);
  }
}
