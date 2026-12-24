import { DemasiadasSolicitudes, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { NombreDeFuncion } from './funciones-de-empresa.js';

/** La empresa no tiene su fila de funciones: nunca se asume un valor, así que lo que mueve dinero se rechaza. */
export class FuncionesSinConfigurar extends ReglaDeNegocioInfringida {
  readonly codigo = 'funciones_sin_configurar';

  constructor() {
    super('Las funciones de Ventas y cobros de la empresa no están configuradas. Avise a soporte.');
  }
}

const AVISO_DE_FUNCION_APAGADA: Readonly<Record<NombreDeFuncion, { codigo: string; mensaje: string }>> = {
  caja: { codigo: 'caja_no_disponible', mensaje: 'La empresa no usa caja con turnos. Enciéndala en las funciones.' },
  credito: { codigo: 'credito_no_disponible', mensaje: 'La empresa no vende a crédito. Enciéndalo en las funciones.' },
  cartera: {
    codigo: 'cartera_no_disponible',
    mensaje: 'La empresa no lleva cartera de clientes. Enciéndala en las funciones.',
  },
  controlDeExistencias: {
    codigo: 'requiere_inventarios',
    mensaje: 'La empresa no controla existencias. Enciéndalo en las funciones.',
  },
};

/** La operación necesita una función que la empresa tiene apagada. */
export class FuncionNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo: string;

  constructor(funcion: NombreDeFuncion) {
    const { codigo, mensaje } = AVISO_DE_FUNCION_APAGADA[funcion];
    super(mensaje, { funcion });
    this.codigo = codigo;
  }
}

/** Se enciende la caja en una cuenta sin el módulo Bancos (decisión del 2026-12-02): el dinero de la caja termina en un banco. */
export class CajaSinBancos extends ReglaDeNegocioInfringida {
  readonly codigo = 'caja_sin_bancos';

  constructor() {
    super(
      'La caja necesita el módulo Bancos: lo que se cobra y se deposita en la caja llega a una cuenta bancaria. Pida a soporte que lo active.',
    );
  }
}

/** Se enciende el control de existencias en una cuenta sin el módulo Inventarios: no hay de dónde descontar. */
export class ExistenciasSinInventarios extends ReglaDeNegocioInfringida {
  readonly codigo = 'existencias_sin_inventarios';

  constructor() {
    super(
      'No se puede encender el control de existencias: la cuenta no tiene dónde llevarlas. Pida a soporte que lo active.',
    );
  }
}

/** Se apaga la cartera con el crédito encendido. */
export class CreditoSinCartera extends ReglaDeNegocioInfringida {
  readonly codigo = 'credito_sin_cartera';

  constructor() {
    super('El crédito necesita la cartera: apague también el crédito en el mismo cambio.');
  }
}

/** Quien configura no ve todas las cajas, así que no puede comprobar que no quede nada pendiente en ellas. */
export class RequiereVerTodasLasCajas extends ReglaDeNegocioInfringida {
  readonly codigo = 'requiere_ver_todas_las_cajas';

  constructor() {
    super('Para apagar esta función debe poder ver todas las cajas de la empresa.');
  }
}

export class CajaConTurnoAbierto extends ReglaDeNegocioInfringida {
  readonly codigo = 'caja_con_turno_abierto';

  constructor(turnos: number) {
    super(`Hay ${turnos} turno(s) abierto(s). Ciérrelos antes de apagar la caja.`, { turnos });
  }
}

export class CajaConEfectivoEnTransito extends ReglaDeNegocioInfringida {
  readonly codigo = 'caja_con_efectivo_en_transito';

  constructor(movimientos: number) {
    super(
      `Hay ${movimientos} depósito(s) o traslado(s) en tránsito. Confírmelos o recházelos antes de apagar la caja.`,
      { movimientos },
    );
  }
}

export class CajaConEfectivoSinRetirar extends ReglaDeNegocioInfringida {
  readonly codigo = 'caja_con_efectivo_sin_retirar';

  constructor(cajas: number) {
    super(`${cajas} caja(s) cerraron con efectivo o cheques. Deposítelos o retírelos antes de apagar la caja.`, {
      cajas,
    });
  }
}

export class ExistenciasConPendientes extends ReglaDeNegocioInfringida {
  readonly codigo = 'existencias_con_pendientes';

  constructor(lineas: number) {
    super(
      `Hay ${lineas} línea(s) por descargar o pedidos sin entregar. Resuélvalos antes de apagar el control de existencias.`,
      { lineas },
    );
  }
}

export class ExistenciasSinConteo extends ReglaDeNegocioInfringida {
  readonly codigo = 'existencias_sin_conteo';

  constructor() {
    super('La empresa tiene mercadería: para apagar el control de existencias indique el conteo valuado a hoy.');
  }
}

/** Lo que se cobra y lo que se debe a los clientes al apagar la cartera, en centavos. */
export interface SaldosDeLaCartera {
  porCobrarCentavos: number;
  aFavorCentavos: number;
  clientes: number;
}

export class CarteraConSaldos extends ReglaDeNegocioInfringida {
  readonly codigo = 'cartera_con_saldos';

  constructor(saldos: SaldosDeLaCartera) {
    super(
      `La cartera tiene saldos de ${saldos.clientes} cliente(s). Cobre, acredite o, si de verdad es incobrable, castigue con su respaldo.`,
      saldos,
    );
  }
}

/** Apagar caja o existencias necesita a otra persona con el permiso y no se la dio. */
export class AutorizacionRequerida extends ReglaDeNegocioInfringida {
  readonly codigo = 'autorizacion_requerida';

  constructor(mensaje = 'Esto necesita la autorización de otra persona con permiso para configurar las funciones.') {
    super(mensaje);
  }
}

/** La credencial de la segunda persona no sirve: no existe, es la misma persona o no tiene el permiso. */
export class AutorizacionInvalida extends ReglaDeNegocioInfringida {
  readonly codigo = 'autorizacion_invalida';

  constructor() {
    super(
      'No se pudo autorizar: revise el usuario y la contraseña de la otra persona. Si esa persona recibió su contraseña de quien creó o administra su usuario, primero debe cambiarla en «Mi contraseña».',
    );
  }
}

/** Hubo cambios de acceso en la cuenta hace poco: apagar sin segunda persona sería una ventana sin control (§24.8-M.4). */
export class AutoaprobacionBloqueada extends ReglaDeNegocioInfringida {
  readonly codigo = 'autoaprobacion_bloqueada';

  constructor(dias: number, para = 'apagar esto') {
    super(
      `En los últimos ${dias} días alguien perdió acceso o permisos. Para ${para} se necesita la autorización de otra persona con permiso; si no la hay, espere a que pasen los ${dias} días.`,
      { dias },
    );
  }
}

/** Demasiados intentos fallidos de autorizar con el mismo usuario (HTTP 429). */
export class DemasiadosIntentosDeAutorizacion extends DemasiadasSolicitudes {
  readonly codigo = 'demasiados_intentos_de_autorizacion';

  constructor(override readonly reintentarEnSegundos: number) {
    super('Demasiados intentos fallidos con ese usuario. Espere unos minutos antes de volver a intentarlo.');
  }
}
