import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El cajón no tiene el efectivo que hay que devolver. El mensaje no dice cuánto falta (arqueo ciego). */
export class EfectivoInsuficienteParaDevolver extends ReglaDeNegocioInfringida {
  readonly codigo = 'efectivo_insuficiente_para_devolver';

  constructor() {
    super('El turno no tiene suficiente efectivo para devolver: registre primero un ingreso de caja.');
  }
}

/** Falta anotar la referencia de la devolución o quién recibió el dinero. */
export class DatosDeDevolucionIncompletos extends DatoInvalido {
  readonly codigo = 'datos_de_devolucion_incompletos';
}
