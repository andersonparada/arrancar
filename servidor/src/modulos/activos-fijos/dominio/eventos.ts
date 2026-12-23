import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import '../../core/contratos/activos-fijos.contratos.js';
import '../../core/contratos/activos-fijos-divisiones.contratos.js';
import '../../core/contratos/activos-fijos-mejoras.contratos.js';
import '../../core/contratos/activos-fijos-puente.contratos.js';

export type DatosDeActivoCapitalizado = EventosDominio['activos-fijos.activo_capitalizado'];
export type DatosDeActivoDividido = EventosDominio['activos-fijos.activo_dividido'];
export type DatosDeDivisionAnulada = EventosDominio['activos-fijos.division_anulada'];
export type DatosDeCostoAnulado = EventosDominio['activos-fijos.costo_anulado'];
export type DatosDeMejoraCapitalizada = EventosDominio['activos-fijos.mejora_capitalizada'];
export type DatosDeMejoraAnulada = EventosDominio['activos-fijos.mejora_anulada'];
export type DatosDeBaseFiscalCambiada = EventosDominio['activos-fijos.base_fiscal_cambiada'];
export type DatosDeActivoTrasladado = EventosDominio['activos-fijos.activo_trasladado'];
export type DatosDeTrasladoAnulado = EventosDominio['activos-fijos.traslado_anulado'];
export type DatosDeActivoDadoDeBaja = EventosDominio['activos-fijos.activo_dado_de_baja'];
export type DatosDeActivoVendido = EventosDominio['activos-fijos.activo_vendido'];
export type DatosDeActivoPuestoEnUso = EventosDominio['activos-fijos.activo_puesto_en_uso'];
export type DatosDeActivoDevueltoAConstruccion = EventosDominio['activos-fijos.activo_devuelto_a_construccion'];
export type DatosDeBajaAnulada = EventosDominio['activos-fijos.baja_anulada'];
export type DatosDeDepreciacionCerrada = EventosDominio['activos-fijos.depreciacion_cerrada'];
export type DatosDeDepreciacionReabierta = EventosDominio['activos-fijos.depreciacion_reabierta'];

/** Se guardaron costos de un activo (lo escuchará Contabilidad, cuando exista). Se publica tras confirmar. */
export class ActivoCapitalizado extends EventoDominio<DatosDeActivoCapitalizado> {
  readonly nombre = 'activos-fijos.activo_capitalizado';

  override readonly version = 2;

  constructor(datos: DatosDeActivoCapitalizado) {
    super(datos);
  }
}

/** Se anuló un costo de un activo. Se publica tras confirmar. */
export class CostoAnulado extends EventoDominio<DatosDeCostoAnulado> {
  readonly nombre = 'activos-fijos.costo_anulado';

  override readonly version = 2;

  constructor(datos: DatosDeCostoAnulado) {
    super(datos);
  }
}

/** Se cerró un mes de depreciación (lo escuchará Contabilidad, cuando exista). Se publica tras confirmar. */
export class DepreciacionCerrada extends EventoDominio<DatosDeDepreciacionCerrada> {
  readonly nombre = 'activos-fijos.depreciacion_cerrada';

  constructor(datos: DatosDeDepreciacionCerrada) {
    super(datos);
  }
}

/** Se reabrió un mes de depreciación: Contabilidad revierte lo del mes. Se publica tras confirmar. */
export class DepreciacionReabierta extends EventoDominio<DatosDeDepreciacionReabierta> {
  readonly nombre = 'activos-fijos.depreciacion_reabierta';

  constructor(datos: DatosDeDepreciacionReabierta) {
    super(datos);
  }
}

/** Se registró una mejora o un costo posterior de un activo en uso. Se publica tras confirmar. */
export class MejoraCapitalizada extends EventoDominio<DatosDeMejoraCapitalizada> {
  readonly nombre = 'activos-fijos.mejora_capitalizada';

  override readonly version = 2;

  constructor(datos: DatosDeMejoraCapitalizada) {
    super(datos);
  }
}

/** Se anuló una mejora o un costo posterior. Se publica tras confirmar. */
export class MejoraAnulada extends EventoDominio<DatosDeMejoraAnulada> {
  readonly nombre = 'activos-fijos.mejora_anulada';

  constructor(datos: DatosDeMejoraAnulada) {
    super(datos);
  }
}

/** Cambió la matrícula o el catastro de un edificio. Se publica tras confirmar. */
export class BaseFiscalCambiada extends EventoDominio<DatosDeBaseFiscalCambiada> {
  readonly nombre = 'activos-fijos.base_fiscal_cambiada';

  constructor(datos: DatosDeBaseFiscalCambiada) {
    super(datos);
  }
}

/** Un activo cambió de ubicación con una boleta de traslado. Se publica tras confirmar. */
export class ActivoTrasladado extends EventoDominio<DatosDeActivoTrasladado> {
  readonly nombre = 'activos-fijos.activo_trasladado';

  constructor(datos: DatosDeActivoTrasladado) {
    super(datos);
  }
}

/** Se anuló una boleta de traslado y el activo volvió a su ubicación anterior. Se publica tras confirmar. */
export class TrasladoAnulado extends EventoDominio<DatosDeTrasladoAnulado> {
  readonly nombre = 'activos-fijos.traslado_anulado';

  constructor(datos: DatosDeTrasladoAnulado) {
    super(datos);
  }
}

/** Un activo se dio de baja (no venta). Se publica tras confirmar. */
export class BajaDeActivoRegistrada extends EventoDominio<DatosDeActivoDadoDeBaja> {
  readonly nombre = 'activos-fijos.activo_dado_de_baja';

  constructor(datos: DatosDeActivoDadoDeBaja) {
    super(datos);
  }
}

/** Un activo se vendió. Se publica tras confirmar. */
export class VentaDeActivoRegistrada extends EventoDominio<DatosDeActivoVendido> {
  readonly nombre = 'activos-fijos.activo_vendido';

  constructor(datos: DatosDeActivoVendido) {
    super(datos);
  }
}

/** Se anuló una baja o venta y el activo volvió a estar en uso. Se publica tras confirmar. */
export class BajaDeActivoAnulada extends EventoDominio<DatosDeBajaAnulada> {
  readonly nombre = 'activos-fijos.baja_anulada';

  constructor(datos: DatosDeBajaAnulada) {
    super(datos);
  }
}

/** Un activo se dividió: salió otro con parte de sus unidades, su costo y su depreciación. Se publica tras confirmar. */
export class ActivoDividido extends EventoDominio<DatosDeActivoDividido> {
  readonly nombre = 'activos-fijos.activo_dividido';

  constructor(datos: DatosDeActivoDividido) {
    super(datos);
  }
}

/** Se anuló una división: el activo nuevo se borró y el origen recuperó su cantidad. Se publica tras confirmar. */
export class DivisionAnulada extends EventoDominio<DatosDeDivisionAnulada> {
  readonly nombre = 'activos-fijos.division_anulada';

  constructor(datos: DatosDeDivisionAnulada) {
    super(datos);
  }
}

/** Un activo en construcción se puso en uso: Contabilidad reclasifica su costo. Se publica dentro de la transacción. */
export class ActivoPuestoEnUso extends EventoDominio<DatosDeActivoPuestoEnUso> {
  readonly nombre = 'activos-fijos.activo_puesto_en_uso';

  constructor(datos: DatosDeActivoPuestoEnUso) {
    super(datos);
  }
}

/** Se deshizo «poner en uso»: el activo volvió a construcción. Se publica dentro de la transacción. */
export class ActivoDevueltoAConstruccion extends EventoDominio<DatosDeActivoDevueltoAConstruccion> {
  readonly nombre = 'activos-fijos.activo_devuelto_a_construccion';

  constructor(datos: DatosDeActivoDevueltoAConstruccion) {
    super(datos);
  }
}

/** Se descartó una línea de la bandeja: Contabilidad saca su costo de la puente. Se publica tras confirmar. */
export class LineaDescartada extends EventoDominio<EventosDominio['activos-fijos.linea_descartada']> {
  readonly nombre = 'activos-fijos.linea_descartada';

  constructor(datos: EventosDominio['activos-fijos.linea_descartada']) {
    super(datos);
  }
}

/** Se devolvió a la bandeja una línea descartada. Se publica tras confirmar. */
export class LineaDevuelta extends EventoDominio<EventosDominio['activos-fijos.linea_devuelta']> {
  readonly nombre = 'activos-fijos.linea_devuelta';

  constructor(datos: EventosDominio['activos-fijos.linea_devuelta']) {
    super(datos);
  }
}

/** Se dijo a qué gasto va una salida que no lo tenía. Se publica tras confirmar. */
export class ConceptoDeGastoCompletado extends EventoDominio<
  EventosDominio['activos-fijos.concepto_de_gasto_completado']
> {
  readonly nombre = 'activos-fijos.concepto_de_gasto_completado';

  constructor(datos: EventosDominio['activos-fijos.concepto_de_gasto_completado']) {
    super(datos);
  }
}
