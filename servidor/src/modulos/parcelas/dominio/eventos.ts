import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import '../../core/contratos/parcelas.contratos.js';

export type DatosDeUsoCambiado = EventosDominio['parcelas.uso_cambiado'];

/** Se abrió, cerró o eliminó un período de uso de una parcela (lo escucharán Contabilidad y los módulos de rubro). */
export class UsoCambiado extends EventoDominio<DatosDeUsoCambiado> {
  readonly nombre = 'parcelas.uso_cambiado';

  constructor(datos: DatosDeUsoCambiado) {
    super(datos);
  }
}

export type DatosDeContratoRegistrado = EventosDominio['parcelas.contrato_registrado'];

/** Se registró o se editó un contrato de tenencia (lo escucharán Contabilidad y los módulos de rubro). */
export class ContratoRegistrado extends EventoDominio<DatosDeContratoRegistrado> {
  readonly nombre = 'parcelas.contrato_registrado';

  constructor(datos: DatosDeContratoRegistrado) {
    super(datos);
  }
}

export type DatosDeContratoTerminado = EventosDominio['parcelas.contrato_terminado'];

/** Un contrato terminó antes o en su fecha. */
export class ContratoTerminado extends EventoDominio<DatosDeContratoTerminado> {
  readonly nombre = 'parcelas.contrato_terminado';

  constructor(datos: DatosDeContratoTerminado) {
    super(datos);
  }
}

export type DatosDeContratoAnulado = EventosDominio['parcelas.contrato_anulado'];

/** Un contrato se anuló por haberse registrado por error. */
export class ContratoAnulado extends EventoDominio<DatosDeContratoAnulado> {
  readonly nombre = 'parcelas.contrato_anulado';

  constructor(datos: DatosDeContratoAnulado) {
    super(datos);
  }
}

export type DatosDeCuotaMarcada = EventosDominio['parcelas.cuota_marcada'];

/** Se marcó, desmarcó u omitió una cuota de renta. */
export class CuotaMarcada extends EventoDominio<DatosDeCuotaMarcada> {
  readonly nombre = 'parcelas.cuota_marcada';

  constructor(datos: DatosDeCuotaMarcada) {
    super(datos);
  }
}
