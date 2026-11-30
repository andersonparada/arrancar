import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del corte (estado de cuenta del emisor) no cumple sus reglas. */
export class CorteInvalido extends DatoInvalido {
  readonly codigo = 'corte_invalido';
}

/** Los cortes y las cuotas son de las tarjetas de crédito, no de las demás cuentas. */
export class CuentaNoEsTarjeta extends ReglaDeNegocioInfringida {
  readonly codigo = 'cuenta_no_es_tarjeta';

  constructor() {
    super('Esta operación es solo de las tarjetas de crédito.');
  }
}

/** Un emisor que cortara dos veces en un mes no cabe en la conciliación mensual: se consulta al usuario. */
export class CorteRepetidoEnElMes extends ReglaDeNegocioInfringida {
  readonly codigo = 'corte_repetido_en_el_mes';

  constructor() {
    super('La tarjeta ya tiene un corte en ese mes: solo se registra un corte por mes.');
  }
}

/** El corte ya se concilió: su fecha y su saldo quedan fijos, y no se elimina sin eliminar antes la conciliación. */
export class CorteConConciliacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'corte_con_conciliacion';

  constructor() {
    super('El corte ya tiene una conciliación: elimínela primero para cambiar la fecha o el saldo del corte.');
  }
}

/** Una tarjeta se concilia por corte: hay que elegir el corte, no un mes. */
export class CorteObligatorio extends DatoInvalido {
  readonly codigo = 'corte_obligatorio';

  constructor() {
    super('La conciliación de una tarjeta de crédito es por corte: elija el corte del estado de cuenta.');
  }
}

/** Solo se concilian cortes que ya llegaron. */
export class CorteNoHaLlegado extends ReglaDeNegocioInfringida {
  readonly codigo = 'corte_no_ha_llegado';

  constructor() {
    super('Solo se pueden conciliar cortes cuya fecha ya llegó.');
  }
}

/** Los cortes se concilian en orden: primero el más antiguo sin conciliar. */
export class CorteFueraDeOrden extends ReglaDeNegocioInfringida {
  readonly codigo = 'corte_fuera_de_orden';

  constructor(esperado: string) {
    super(`Debe conciliar primero el corte del ${esperado.split('-').reverse().join('/')}.`);
  }
}

/** Una compra se reparte en 2 a 60 cuotas, y solo un cargo de una tarjeta de crédito. */
export class CuotasInvalidas extends DatoInvalido {
  readonly codigo = 'cuotas_invalidas';
}

/** Alguna cuota ya la facturó el emisor (está marcada en una conciliación): el cargo ya no se cambia. */
export class CuotasYaFacturadas extends ReglaDeNegocioInfringida {
  readonly codigo = 'cuotas_ya_facturadas';

  constructor() {
    super('Alguna cuota de este cargo ya se marcó en una conciliación: quite esas marcas antes de cambiarlo.');
  }
}
