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

/** Con Bancos, devolver con cheque o nota del banco al anular una venta sin caja es un paso aparte (CXC-DG-E). */
export class DevolucionPorBancoNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_por_banco_no_disponible';

  constructor() {
    super('Todavía no se puede anotar aquí un dinero devuelto por el banco.');
  }
}
