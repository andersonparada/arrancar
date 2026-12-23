import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del saldo inicial de un ciclo no cumple sus reglas (fecha de corte, rubros o montos). */
export class SaldoInicialInvalido extends DatoInvalido {
  readonly codigo = 'saldo_inicial_invalido';
}

/** La empresa todavía no tiene fecha de inicio: sin ella no se sabe qué es «antes» del sistema. */
export class SaldoInicialSinFechaDeInicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_inicial_sin_fecha_de_inicio';

  constructor() {
    super('La empresa aún no tiene fecha de inicio: fíjela en Empresas antes de cargar saldos iniciales.');
  }
}

/** La carga inicial de la empresa ya se cerró: los saldos de antes no se cambian. */
export class SaldoInicialConCargaCerrada extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_inicial_con_carga_cerrada';

  constructor() {
    super('La carga inicial de la empresa ya se cerró: reábrala en Empresas para cargar saldos iniciales.');
  }
}

/** El ciclo ya tiene movimientos que no son de su saldo inicial: el saldo de antes se carga primero. */
export class SaldoInicialConMovimientos extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_inicial_con_movimientos';

  constructor() {
    super(
      'El ciclo ya tiene movimientos propios del sistema: el saldo inicial se carga antes que cualquier otro costo.',
    );
  }
}

/** Ya hay saldo del rubro en el ciclo: un rubro se carga una sola vez. */
export class SaldoInicialDelRubroRepetido extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_inicial_del_rubro_repetido';

  constructor() {
    super('El rubro ya tiene saldo inicial en este ciclo.');
  }
}

/** Cambiar la fecha de inicio dejaría saldos iniciales de Cultivos con fecha igual o posterior a ella. */
export class FechaDeInicioConSaldosDeCultivos extends ReglaDeNegocioInfringida {
  readonly codigo = 'fecha_de_inicio_con_saldos_de_cultivos';

  constructor(cantidad: number) {
    super(
      `${cantidad} ciclos de Cultivos tienen saldo inicial con fecha de corte igual o posterior a esa fecha de inicio: corrija esos saldos antes de cambiarla.`,
      { cantidad },
    );
  }
}

/** La plantación nacida de la carga inicial (activo que ya existía) no pasa por las acciones de Activos fijos de Cultivos. */
export class PlantacionDeLaCargaInicial extends ReglaDeNegocioInfringida {
  readonly codigo = 'plantacion_de_la_carga_inicial';

  constructor(accion: string) {
    super(
      `El activo de esta plantación ya estaba en Activos fijos al cargar la empresa: no se puede ${accion} desde Cultivos. Hágalo en Activos fijos.`,
    );
  }
}

/** El activo elegido no sirve para la plantación (de otro módulo, ya dado de baja o ya ligado a otra plantación). */
export class ActivoNoSirveParaPlantacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'activo_no_sirve_para_plantacion';

  constructor(motivo: string) {
    super(`El activo no sirve para la plantación: ${motivo}.`);
  }
}

/** La formación de la plantación ya tiene costo propio: ese costo pasa a Activos fijos al iniciar su producción. */
export class PlantacionConCostoDeFormacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'plantacion_con_costo_de_formacion';

  constructor() {
    super(
      'La formación de la plantación ya tiene costos: use «Iniciar producción» para pasarlos a Activos fijos. Ligar un activo que ya existía solo sirve si la formación no tiene costos en el sistema.',
    );
  }
}

/** Corregir, quitar o desligar con la carga ya cerrada: el ajuste se hace en Contabilidad, nunca desde Cultivos. */
export class CorreccionConCargaCerrada extends ReglaDeNegocioInfringida {
  readonly codigo = 'correccion_con_carga_cerrada';

  constructor() {
    super(
      'La carga inicial de la empresa ya se cerró: lo cargado no se corrige desde Cultivos. El ajuste se hace en la contabilidad con una partida.',
    );
  }
}

/** El ciclo no tiene saldo inicial vigente que corregir o quitar. */
export class CicloSinSaldoInicial extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_sin_saldo_inicial';

  constructor() {
    super('El ciclo no tiene saldo inicial vigente.');
  }
}

/** La plantación no está ligada a un activo que ya existía al empezar: solo esa ligadura se deshace aquí. */
export class PlantacionNoLigadaALaCarga extends ReglaDeNegocioInfringida {
  readonly codigo = 'plantacion_no_ligada_a_la_carga';

  constructor() {
    super(
      'Esta plantación pasó a producción desde Cultivos. Si fue un error, use «anular inicio de producción»; si ya no se puede, la corrección es la baja o el ajuste en Activos fijos y una partida en la contabilidad.',
    );
  }
}
