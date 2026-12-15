import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del cargo por depreciación no cumple sus reglas. */
export class CargoInvalido extends DatoInvalido {
  readonly codigo = 'cargo_de_depreciacion_invalido';
}

/** El cargo por depreciación ya estaba anulado. */
export class CargoYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'cargo_de_depreciacion_ya_anulado';

  constructor() {
    super('El cargo por depreciación ya está anulado.');
  }
}

/** Activos fijos todavía no cerró la depreciación de ese mes: lo que se cargue podría cambiar. */
export class DepreciacionNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'depreciacion_no_disponible';

  constructor() {
    super('Activos fijos todavía no cierra la depreciación de ese mes: ciérrela primero para cargarla.');
  }
}

/** El activo ya tiene vigente un cargo de ese mes al mismo destino, o ya se cargó toda su depreciación. */
export class CargoDeDepreciacionRepetido extends ReglaDeNegocioInfringida {
  readonly codigo = 'cargo_de_depreciacion_repetido';

  constructor(mensaje = 'Ese activo ya tiene cargada su depreciación de ese mes en ese destino.') {
    super(mensaje);
  }
}

/** Lo que se quiere cargar pasa de la depreciación del mes que da Activos fijos. */
export class CargoMayorQueLaDepreciacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'cargo_mayor_que_la_depreciacion';

  constructor(mensaje = 'Lo cargado de ese activo en el mes no puede pasar de su depreciación del mes.') {
    super(mensaje);
  }
}

/** La plantación no tiene una campaña abierta en ese mes: su depreciación queda como gasto. */
export class CampanaNoAbiertaEnElMes extends ReglaDeNegocioInfringida {
  readonly codigo = 'campana_no_abierta_en_el_mes';

  constructor() {
    super('La plantación no tiene una campaña abierta en ese mes: su depreciación queda como gasto del período.');
  }
}
