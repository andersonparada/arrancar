import { ErrorEsperado } from '../dominio/errores.js';

/**
 * No existe o no está al alcance de quien lo pide. Ambos casos responden igual
 * para no revelar si un registro de otra cuenta existe.
 */
export class RecursoNoEncontrado extends ErrorEsperado {
  readonly codigo: string = 'no_encontrado';

  constructor(recurso: string) {
    super(`${recurso} no existe o no tiene acceso.`);
  }
}

/** Ya hay un registro con un dato que debe ser único, por ejemplo el mismo NIT. */
export class RecursoDuplicado extends ErrorEsperado {
  readonly codigo: string = 'conflicto';
}

/** El registro está relacionado con otros datos, así que no se puede eliminar. */
export class RecursoEnUso extends ErrorEsperado {
  readonly codigo: string = 'en_uso';

  constructor(mensaje = 'El registro está relacionado con otros datos y no se puede eliminar.', detalles?: unknown) {
    super(mensaje, detalles);
  }
}

/**
 * La base rechazó cambiar un DTE ya registrado o la certificación de una venta (disparadores de Ventas y cobros,
 * SQLSTATE `AR002`; HTTP 409). El mensaje nunca lleva el texto de PostgreSQL.
 */
export class CertificacionFelInmutable extends RecursoEnUso {
  override readonly codigo: string = 'certificacion_fel_inmutable';

  constructor() {
    super(
      'La certificación del DTE no se puede cambiar así: ya está verificada, anulada, descartada o ligada a una venta.',
    );
  }
}

/** La venta espera al certificador por una anulación o una nota (disparador de Ventas y cobros, SQLSTATE `AR012`; HTTP 409). */
export class VentaConAnulacionPedida extends RecursoEnUso {
  override readonly codigo: string = 'anulacion_en_tramite';

  constructor() {
    super('Esta venta tiene pendiente una anulación o una devolución con el certificador: termínela antes.');
  }
}

/** Una nota de débito o rebaja de la venta espera al certificador (disparador, `AR014`; HTTP 409). */
export class VentaConNotaPedida extends RecursoEnUso {
  override readonly codigo: string = 'nota_en_tramite';

  constructor() {
    super('Hay una nota de esta venta esperando al certificador: espere su respuesta antes de seguir.');
  }
}

/** El saldo es de una nota certificada cuya devolución falta terminar (disparador de Ventas y cobros, `AR013`; HTTP 409). */
export class SaldoDeNotaPorCompletar extends RecursoEnUso {
  override readonly codigo: string = 'nota_por_completar';

  constructor() {
    super(
      'Ese saldo es de una nota de crédito cuya devolución falta terminar: en la venta, use «Terminar la devolución».',
    );
  }
}

/** Otra operación tiene tomado lo que esta necesita (espera agotada o bloqueo en cruz): conviene reintentar (HTTP 409). */
export class OperacionOcupada extends ErrorEsperado {
  readonly codigo: string = 'operacion_ocupada';

  constructor(mensaje = 'Otra operación está usando lo mismo; intente de nuevo.') {
    super(mensaje);
  }
}

/** No hay una sesión válida: el cliente vuelve a la pantalla de inicio de sesión. */
export class NoAutenticado extends ErrorEsperado {
  readonly codigo: string = 'no_autenticado';

  constructor(mensaje = 'Debe iniciar sesión.') {
    super(mensaje);
  }
}

export class AccesoDenegado extends ErrorEsperado {
  readonly codigo: string = 'sin_permiso';

  constructor(mensaje = 'No tiene permiso para realizar esta acción.', detalles?: unknown) {
    super(mensaje, detalles);
  }
}

/** Soporte consulta y configura, pero no registra ni autoriza operaciones (SOP-1). */
export class SuperaccesoNoOpera extends AccesoDenegado {
  override readonly codigo: string = 'superacceso_no_opera';

  constructor(
    mensaje = 'Soporte consulta y configura, pero no registra ni autoriza operaciones: debe hacerlo un usuario de la empresa.',
  ) {
    super(mensaje);
  }
}

/** Después del alta, soporte no administra usuarios ni roles de la cuenta: solo recupera al propietario (SOP-1c). */
export class SoporteSoloRecuperaAlPropietario extends AccesoDenegado {
  override readonly codigo = 'soporte_solo_recupera_al_propietario';

  constructor() {
    super(
      'La cuenta ya terminó su alta: los usuarios, roles y permisos los administra la empresa. Soporte solo puede ' +
        'restablecer la contraseña de quien muestra el botón «Restablecer contraseña» en Usuarios.',
    );
  }
}

export class AccesoDelPropietarioProtegido extends AccesoDenegado {
  override readonly codigo = 'acceso_del_propietario_protegido';

  constructor() {
    super('Soporte no le puede quitar el acceso total al propietario de la cuenta.');
  }
}

export class DebeCambiarLaContrasena extends AccesoDenegado {
  override readonly codigo = 'debe_cambiar_la_contrasena';

  constructor() {
    super('Antes de continuar, cambie la contraseña que le dieron por una que solo usted conozca.');
  }
}
