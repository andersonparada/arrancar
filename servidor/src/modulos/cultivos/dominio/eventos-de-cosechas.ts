import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import '../../core/contratos/cultivos-cosechas.contratos.js';

export type DatosDeCosechaRegistrada = EventosDominio['cultivos.cosecha_registrada'];

/** Una cosecha entró a la bodega (lo escuchará Contabilidad en CU-CT). */
export class CosechaRegistrada extends EventoDominio<DatosDeCosechaRegistrada> {
  readonly nombre = 'cultivos.cosecha_registrada';

  constructor(datos: DatosDeCosechaRegistrada) {
    super(datos);
  }
}

/** Se anuló una cosecha: compensa a `CosechaRegistrada`. */
export class CosechaAnulada extends EventoDominio<DatosDeCosechaRegistrada> {
  readonly nombre = 'cultivos.cosecha_anulada';

  constructor(datos: DatosDeCosechaRegistrada) {
    super(datos);
  }
}

export type DatosDePerdidaRegistrada = EventosDominio['cultivos.perdida_registrada'];

/** Se dio de baja una parte del cultivo en pie (lo escuchará Contabilidad en CU-CT). */
export class PerdidaRegistrada extends EventoDominio<DatosDePerdidaRegistrada> {
  readonly nombre = 'cultivos.perdida_registrada';

  constructor(datos: DatosDePerdidaRegistrada) {
    super(datos);
  }
}

/** Se anuló una pérdida: compensa a `PerdidaRegistrada`. */
export class PerdidaAnulada extends EventoDominio<DatosDePerdidaRegistrada> {
  readonly nombre = 'cultivos.perdida_anulada';

  constructor(datos: DatosDePerdidaRegistrada) {
    super(datos);
  }
}

type DatosDeReclasificacion = EventosDominio['cultivos.perdida_reclasificada'];

/** La pérdida que no tenía acta ya la tiene: Contabilidad mueve su gasto a la llave `con_acta`. */
export class PerdidaReclasificada extends EventoDominio<DatosDeReclasificacion> {
  readonly nombre = 'cultivos.perdida_reclasificada';

  constructor(datos: DatosDeReclasificacion) {
    super(datos);
  }
}
