import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** La máscara de códigos no tiene la forma pedida (de 4 a 6 niveles de dígitos 9 separados por puntos). */
export class MascaraInvalida extends DatoInvalido {
  readonly codigo = 'mascara_invalida';
}

/** El código de la cuenta no cumple la máscara de la empresa. */
export class CodigoFueraDeLaMascara extends DatoInvalido {
  readonly codigo = 'codigo_fuera_de_la_mascara';
}

/** Un dato de la cuenta no cumple sus reglas. */
export class CuentaInvalida extends DatoInvalido {
  readonly codigo = 'cuenta_invalida';
}

/** Los datos del inicio de la contabilidad no cumplen sus reglas. */
export class InicioInvalido extends DatoInvalido {
  readonly codigo = 'inicio_invalido';
}

/** Una cuenta de detalle recibe movimientos: no puede tener cuentas inferiores. */
export class CuentaNoEsDeDetalle extends ReglaDeNegocioInfringida {
  readonly codigo = 'cuenta_no_es_de_detalle';

  constructor(
    mensaje = 'La cuenta superior es de detalle: solo las cuentas de mayor pueden tener cuentas inferiores.',
  ) {
    super(mensaje);
  }
}

/** La cuenta tiene cuentas inferiores: se elimina de abajo hacia arriba. */
export class CuentaConHijas extends ReglaDeNegocioInfringida {
  readonly codigo = 'cuenta_con_hijas';

  constructor() {
    super('La cuenta tiene cuentas inferiores. Elimínelas antes o inactívela.');
  }
}

/** Todavía no hay inicio de la contabilidad: sin él no hay máscara para los códigos. */
export class ContabilidadSinIniciar extends ReglaDeNegocioInfringida {
  readonly codigo = 'contabilidad_sin_iniciar';

  constructor() {
    super('Inicie la contabilidad de la empresa antes de crear cuentas.');
  }
}

/** La máscara no se cambia una vez que hay cuentas. */
export class MascaraConCuentas extends ReglaDeNegocioInfringida {
  readonly codigo = 'mascara_con_cuentas';

  constructor() {
    super('La máscara de códigos no se cambia mientras la empresa tenga cuentas.');
  }
}

/** El caso «desde una fecha posterior» exige la carga inicial cerrada. */
export class CargaInicialAbierta extends ReglaDeNegocioInfringida {
  readonly codigo = 'carga_inicial_abierta';

  constructor() {
    super('Cierre la carga inicial de la empresa antes de iniciar la contabilidad desde una fecha posterior.');
  }
}

/** Un enlace de rol no cumple sus reglas (la llave no corresponde al rol, o no existe). */
export class EnlaceInvalido extends DatoInvalido {
  readonly codigo = 'enlace_invalido';

  /** `campo` dice a qué dato del formulario o columna del Excel se refiere. */
  constructor(mensaje: string, campo?: string) {
    super(mensaje, campo ? { campo } : undefined);
  }
}

/** Quién quiso usar la cuenta: de eso depende qué se le pide hacer (CT-ORI-m, H5). */
export type UsoDeCuenta = 'automatica' | 'reversa_manual' | 'escrita';

const DE_LA_ORIGINAL = 'y la usó la partida original. Reactívela y';

const QUE_HACER: Record<UsoDeCuenta, string> = {
  automatica: `${DE_LA_ORIGINAL} pulse «Volver a procesar» en «Hechos sin partida». Si al final queda con saldo, trasládelo.`,
  reversa_manual: `${DE_LA_ORIGINAL} vuelva a intentarlo. Si al final queda con saldo, trasládelo.`,
  escrita: '',
};

/** Una cuenta inactiva no recibe enlaces ni movimientos. */
export class CuentaInactiva extends ReglaDeNegocioInfringida {
  readonly codigo = 'cuenta_inactiva';

  constructor({ codigo, nombre }: { codigo: string; nombre: string }, uso: UsoDeCuenta) {
    const inactiva = `La cuenta ${codigo} ${nombre} está inactiva`;
    super(uso === 'escrita' ? `${inactiva}: reactívela o elija otra.` : `${inactiva} ${QUE_HACER[uso]}`);
  }
}

/** La cuenta tiene líneas o saldo: no cambia de naturaleza, tipo ni deja de ser de detalle, ni se inactiva con saldo. */
export class CuentaConMovimientos extends ReglaDeNegocioInfringida {
  readonly codigo = 'cuenta_con_movimientos';

  constructor(mensaje: string) {
    super(mensaje);
  }
}

/** Ya hay partidas contabilizadas: ni la fecha ni el caso del inicio de la contabilidad se cambian. */
export class InicioConPartidas extends ReglaDeNegocioInfringida {
  readonly codigo = 'inicio_con_partidas';

  constructor() {
    super(
      'Ya hay partidas contabilizadas: en «Inicio de la contabilidad» ya no se cambian la fecha ni «La contabilidad ' +
        'empieza». Si cambió la fecha de inicio de la empresa, devuélvale en la carga inicial la que tenía.',
    );
  }
}

/** La cuenta está enlazada a un rol de sistema: quítele el enlace antes de inactivarla o de volverla de mayor. */
export class CuentaConEnlaces extends ReglaDeNegocioInfringida {
  readonly codigo = 'cuenta_con_enlaces';

  constructor() {
    super('La cuenta está enlazada a un rol de sistema. Quite sus enlaces contables antes de inactivarla o cambiarla.');
  }
}

/** El rubro decide el patrimonio y los estados: no cambia si un enlace lo pide o hay partidas en un mes cerrado. */
export class CuentaConRubroFijo extends ReglaDeNegocioInfringida {
  readonly codigo = 'cuenta_con_rubro_fijo';

  constructor(mensaje: string) {
    super(mensaje);
  }
}

/** Ya hay una partida de apertura escrita por el contador: otra importada duplicaría el balance de apertura. */
export class AperturaDelContadorYaExiste extends ReglaDeNegocioInfringida {
  readonly codigo = 'apertura_del_contador_ya_existe';

  constructor() {
    super('Ya hay una partida de apertura escrita. Elimine el borrador o anule la partida antes de importar otra.');
  }
}

/** Las aperturas de los módulos ya están armadas: para armarlas otra vez, primero se cancelan (reabrir la carga). */
export class AperturasYaArmadas extends ReglaDeNegocioInfringida {
  readonly codigo = 'aperturas_ya_armadas';

  constructor() {
    super('Las aperturas de los módulos ya están armadas.');
  }
}

/** Cancelar la apertura de un módulo apagado perdería sus saldos: al armarla otra vez no respondería. */
export class AperturaDeModuloApagado extends ReglaDeNegocioInfringida {
  readonly codigo = 'apertura_de_modulo_apagado';

  constructor(modulos: readonly string[]) {
    const uno = modulos.length === 1;
    super(
      `La apertura de la contabilidad incluye saldos de ${new Intl.ListFormat('es').format(modulos)}, que ` +
        `${uno ? 'está apagado' : 'están apagados'}. Si continúa, esos saldos se perderían. Pida a soporte que ` +
        `${uno ? 'lo' : 'los'} active. Después vuelva a intentarlo. Cuando la apertura quede armada otra vez, ` +
        `${uno ? 'el módulo se puede apagar' : 'esos módulos se pueden apagar'} de nuevo.`,
      { modulos },
    );
  }
}

/** Armar las aperturas de los módulos necesita la cuenta de la puente: sin ese enlace no hay contra qué cuadrarlas. */
export class AperturaSinEnlace extends ReglaDeNegocioInfringida {
  readonly codigo = 'apertura_sin_enlace';

  constructor(rol: string, llave: string | null) {
    super(
      `Falta enlazar una cuenta contable al rol «${rol}»${llave ? ` (llave ${llave})` : ''} para armar la apertura de la contabilidad.`,
      { rol, llave },
    );
  }
}
