import { DatoInvalido, DemasiadasSolicitudes, ReglaDeNegocioInfringida } from '../../compartido/dominio/errores.js';

/** Quien administra no puede quitarse el acceso ni cambiarse sus roles y permisos: se daría poder a través de sí mismo. */
export class NoPuedeCambiarseASiMismo extends ReglaDeNegocioInfringida {
  readonly codigo = 'no_puede_cambiarse_a_si_mismo';

  constructor() {
    super('No puede cambiar sus propias empresas, roles ni permisos, ni desactivarse.');
  }
}

/**
 * Un usuario que también trabaja para otra cuenta tiene datos que esta cuenta no
 * controla; solo se le pueden cambiar los accesos a las empresas de esta cuenta.
 */
export class UsuarioDeVariasCuentas extends ReglaDeNegocioInfringida {
  readonly codigo = 'usuario_de_varias_cuentas';
}

export class EmpresaRepetida extends DatoInvalido {
  readonly codigo = 'empresa_repetida';

  constructor() {
    super('Una empresa aparece dos veces.');
  }
}

export class EmpresaAjena extends DatoInvalido {
  readonly codigo = 'empresa_ajena';

  constructor() {
    super('Una de las empresas no es válida.');
  }
}

export class RolAjeno extends DatoInvalido {
  readonly codigo = 'rol_ajeno';

  constructor() {
    super('Uno de los roles no es válido.');
  }
}

export class SinNombreDeUsuarioLibre extends ReglaDeNegocioInfringida {
  readonly codigo = 'sin_nombre_de_usuario_libre';

  constructor() {
    super('No se pudo generar un usuario libre con ese nombre; escríbalo a mano (solo letras).');
  }
}

/** Quien cambia su propia contraseña debe escribir la actual. */
export class ContrasenaActualIncorrecta extends DatoInvalido {
  readonly codigo = 'contrasena_actual_incorrecta';

  constructor() {
    super('La contraseña actual no es correcta.');
  }
}

/** El usuario o la contraseña escritos para autorizar no coinciden; nunca dice cuál de los dos falló (A-13). */
export class CredencialIncorrecta extends ReglaDeNegocioInfringida {
  readonly codigo = 'credencial_incorrecta';

  constructor() {
    super('Usuario o contraseña incorrectos. Si es la contraseña que le dieron, primero entre con ella y cámbiela.');
  }
}

/** Se agotaron los intentos de verificar una credencial (HTTP 429). */
export class DemasiadosIntentosDeCredencial extends DemasiadasSolicitudes {
  readonly codigo = 'demasiados_intentos_de_credencial';

  constructor(override readonly reintentarEnSegundos: number) {
    super('Demasiados intentos fallidos. Espere unos minutos e inténtelo de nuevo.');
  }
}

/** La contraseña temporal que puso otra persona no se puede repetir: la conoce quien la puso. */
export class ContrasenaRepetida extends DatoInvalido {
  readonly codigo = 'contrasena_repetida';

  constructor() {
    super('La contraseña nueva debe ser distinta de la que le dieron.', [
      { campo: 'contrasena', mensaje: 'Escriba una distinta de la actual.' },
    ]);
  }
}

/** Cada escritura toma la cuenta un momento: sin tope, repetirla sin parar retrasaría el fin del alta (SOP-1d). */
export class DemasiadosCambiosDeUsuarios extends DemasiadasSolicitudes {
  readonly codigo = 'demasiados_cambios_de_usuarios';

  constructor() {
    super('Hizo demasiados cambios de usuarios en poco tiempo. Espere un minuto e inténtelo de nuevo.');
  }
}
