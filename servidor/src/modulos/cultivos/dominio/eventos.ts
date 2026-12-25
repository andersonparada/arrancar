import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import '../../core/contratos/cultivos.contratos.js';

export type DatosDeRentaEnEspecie = EventosDominio['cultivos.renta_en_especie_devengada'];

/** Se devengó la renta en especie de un mes (lo escuchará Contabilidad en CU-CT). */
export class RentaEnEspecieDevengada extends EventoDominio<DatosDeRentaEnEspecie> {
  readonly nombre = 'cultivos.renta_en_especie_devengada';

  constructor(datos: DatosDeRentaEnEspecie) {
    super(datos);
  }
}

/** Se anuló una renta devengada: compensa a `RentaEnEspecieDevengada`. */
export class RentaEnEspecieAnulada extends EventoDominio<DatosDeRentaEnEspecie> {
  readonly nombre = 'cultivos.renta_en_especie_anulada';

  constructor(datos: DatosDeRentaEnEspecie) {
    super(datos);
  }
}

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

export type DatosDeInsumosAplicados = EventosDominio['cultivos.insumos_aplicados'];

/** Una aplicación sacó insumos de la bodega para el ciclo (lo escuchará Contabilidad en CU-CT). */
export class InsumosAplicados extends EventoDominio<DatosDeInsumosAplicados> {
  readonly nombre = 'cultivos.insumos_aplicados';

  constructor(datos: DatosDeInsumosAplicados) {
    super(datos);
  }
}

export type DatosDeAplicacionAnulada = EventosDominio['cultivos.aplicacion_anulada'];

/** Se anuló una aplicación: compensa a `InsumosAplicados`. */
export class AplicacionAnulada extends EventoDominio<DatosDeAplicacionAnulada> {
  readonly nombre = 'cultivos.aplicacion_anulada';

  constructor(datos: DatosDeAplicacionAnulada) {
    super(datos);
  }
}

export type DatosDeInsumosRecalculados = EventosDominio['cultivos.insumos_recalculados'];

/** Cambió el costo de un insumo ya aplicado: la diferencia va al ciclo si está abierto, o a variación si no. */
export class InsumosRecalculados extends EventoDominio<DatosDeInsumosRecalculados> {
  readonly nombre = 'cultivos.insumos_recalculados';
  override readonly version = 2;

  constructor(datos: DatosDeInsumosRecalculados) {
    super(datos);
  }
}

export type DatosDeAjusteDeDivisionAVariacion = EventosDominio['cultivos.ajuste_de_division_a_variacion'];

/** Parte de un recálculo fue a variación de producción por un ciclo nuevo de una división ya cerrado (Contabilidad lo escucha en CU-CT). */
export class AjusteDeDivisionAVariacion extends EventoDominio<DatosDeAjusteDeDivisionAVariacion> {
  readonly nombre = 'cultivos.ajuste_de_division_a_variacion';

  constructor(datos: DatosDeAjusteDeDivisionAVariacion) {
    super(datos);
  }
}

export type DatosDeAjusteDeDivisionDesdeVariacion = EventosDominio['cultivos.ajuste_de_division_desde_variacion'];

/** El ciclo nuevo abierto de una división recibió su parte de un recálculo cuyo origen ya estaba cerrado. */
export class AjusteDeDivisionDesdeVariacion extends EventoDominio<DatosDeAjusteDeDivisionDesdeVariacion> {
  readonly nombre = 'cultivos.ajuste_de_division_desde_variacion';

  constructor(datos: DatosDeAjusteDeDivisionDesdeVariacion) {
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

export type DatosDeRepartoRegistrado = EventosDominio['cultivos.reparto_registrado'];

/** Se repartió la bolsa común de una localidad en un mes (lo escuchará Contabilidad en CU-CT). */
export class RepartoRegistrado extends EventoDominio<DatosDeRepartoRegistrado> {
  readonly nombre = 'cultivos.reparto_registrado';

  constructor(datos: DatosDeRepartoRegistrado) {
    super(datos);
  }
}

/** Se anuló un reparto: compensa a `RepartoRegistrado`. */
export class RepartoAnulado extends EventoDominio<DatosDeRepartoRegistrado> {
  readonly nombre = 'cultivos.reparto_anulado';

  constructor(datos: DatosDeRepartoRegistrado) {
    super(datos);
  }
}

export type DatosDeDepreciacionCargada = EventosDominio['cultivos.depreciacion_cargada'];

/** La depreciación de un mes de un activo se cargó a un ciclo o a la bolsa (lo escuchará Contabilidad en CU-CT). */
export class DepreciacionCargada extends EventoDominio<DatosDeDepreciacionCargada> {
  readonly nombre = 'cultivos.depreciacion_cargada';

  constructor(datos: DatosDeDepreciacionCargada) {
    super(datos);
  }
}

/** Se anuló un cargo por depreciación: compensa a `DepreciacionCargada`. */
export class CargoDeDepreciacionAnulado extends EventoDominio<DatosDeDepreciacionCargada> {
  readonly nombre = 'cultivos.cargo_de_depreciacion_anulado';

  constructor(datos: DatosDeDepreciacionCargada) {
    super(datos);
  }
}

export type DatosDeCostoDePlanilla = EventosDominio['cultivos.costo_de_planilla_asignado'];

/** El costo de una planilla aprobada llegó a las siembras (lo escucha Contabilidad). */
export class CostoDePlanillaAsignado extends EventoDominio<DatosDeCostoDePlanilla> {
  readonly nombre = 'cultivos.costo_de_planilla_asignado';

  constructor(datos: DatosDeCostoDePlanilla) {
    super(datos);
  }
}

export class CostoDePlanillaReclasificado extends EventoDominio<
  EventosDominio['cultivos.costo_de_planilla_reclasificado']
> {
  readonly nombre = 'cultivos.costo_de_planilla_reclasificado';

  constructor(datos: EventosDominio['cultivos.costo_de_planilla_reclasificado']) {
    super(datos);
  }
}

/** Se anuló la planilla: compensa a `CostoDePlanillaAsignado`. */
export class CostoDePlanillaAnulado extends EventoDominio<DatosDeCostoDePlanilla> {
  readonly nombre = 'cultivos.costo_de_planilla_anulado';

  constructor(datos: DatosDeCostoDePlanilla) {
    super(datos);
  }
}
