import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type {
  CastigoRegistrado as DatosDeCastigo,
  RecuperacionRegistrada as DatosDeRecuperacion,
} from '../../core/contratos/cuentas-por-cobrar.contratos.js';

export class CastigoRegistrado extends EventoDominio<DatosDeCastigo> {
  readonly nombre = 'cuentas-por-cobrar.castigo_registrado';
  constructor(datos: DatosDeCastigo) {
    super(datos);
  }
}

export class CastigoAnulado extends EventoDominio<DatosDeCastigo & { fechaDeAnulacion: string }> {
  readonly nombre = 'cuentas-por-cobrar.castigo_anulado';
  constructor(datos: DatosDeCastigo & { fechaDeAnulacion: string }) {
    super(datos);
  }
}

export class RecuperacionRegistrada extends EventoDominio<DatosDeRecuperacion> {
  readonly nombre = 'cuentas-por-cobrar.recuperacion_registrada';
  constructor(datos: DatosDeRecuperacion) {
    super(datos);
  }
}

export class RecuperacionAnulada extends EventoDominio<DatosDeRecuperacion & { fechaDeAnulacion: string }> {
  readonly nombre = 'cuentas-por-cobrar.recuperacion_anulada';
  constructor(datos: DatosDeRecuperacion & { fechaDeAnulacion: string }) {
    super(datos);
  }
}
