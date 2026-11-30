import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El conteo trae una denominación que no existe, repetida o una cantidad que no es un entero. */
export class ConteoInvalido extends DatoInvalido {
  readonly codigo = 'conteo_invalido';

  constructor(detalle: string) {
    super(detalle, { campo: 'conteo' });
  }
}

/** Un cheque contado no trae número, banco o monto válidos, o está repetido. */
export class ChequesInvalidos extends DatoInvalido {
  readonly codigo = 'cheques_invalidos';

  constructor(detalle: string) {
    super(detalle, { campo: 'cheques' });
  }
}

/** Los otros medios declarados (tarjeta, transferencia…) no cumplen su forma. */
export class OtrosMediosInvalidos extends DatoInvalido {
  readonly codigo = 'otros_medios_invalidos';

  constructor(detalle: string) {
    super(detalle, { campo: 'otrosMedios' });
  }
}

/** Con una diferencia fuera de la tolerancia el arqueo dice por qué. Solo se pide en un arqueo que no es ciego: en el ciego avisar de la diferencia la revelaría. */
export class MotivoDeDiferenciaObligatorio extends DatoInvalido {
  readonly codigo = 'motivo_de_diferencia_obligatorio';

  constructor() {
    super('Hay una diferencia: escriba el motivo.', { campo: 'motivoDeDiferencia' });
  }
}

/** El arqueo ya se anuló. */
export class ArqueoYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'arqueo_ya_anulado';

  constructor() {
    super('El arqueo ya está anulado.');
  }
}

/** El turno ya tiene un arqueo de cierre vigente: se anula para hacer otro. */
export class ArqueoDeCierreRepetido extends ReglaDeNegocioInfringida {
  readonly codigo = 'arqueo_de_cierre_repetido';

  constructor() {
    super('El turno ya tiene un arqueo de cierre vigente: anúlelo para hacer otro.');
  }
}

/** Cambió el efectivo o los cheques del turno después del arqueo de cierre: hay que contar otra vez. */
export class ArqueoDesactualizado extends ReglaDeNegocioInfringida {
  readonly codigo = 'arqueo_desactualizado';

  constructor() {
    super('El turno cambió después del arqueo de cierre: anúlelo y cuente otra vez.');
  }
}
