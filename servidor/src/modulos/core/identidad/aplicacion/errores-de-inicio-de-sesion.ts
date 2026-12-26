import { NoAutenticado } from '../../compartido/aplicacion/errores.js';
import { DemasiadasSolicitudes } from '../../compartido/dominio/errores.js';

/**
 * `usuarioConocido` solo sirve para el registro del servidor y no viaja en la respuesta. Es `null` cuando ese usuario
 * no existe: lo escrito ahí a veces es la contraseña y no se anota en ningún lado.
 */
export class CredencialesIncorrectas extends NoAutenticado {
  constructor(readonly usuarioConocido: string | null) {
    super('Usuario o contraseña incorrectos.');
  }
}

/** Muchos fallos seguidos con un mismo nombre de usuario: hay que esperar un momento (HTTP 429). */
export class DemasiadosIntentosDeInicioDeSesion extends DemasiadasSolicitudes {
  readonly codigo = 'demasiados_intentos_de_inicio_de_sesion';

  constructor(
    override readonly reintentarEnSegundos: number,
    readonly usuarioConocido: string | null,
  ) {
    const espera = reintentarEnSegundos === 1 ? '1 segundo' : `${reintentarEnSegundos} segundos`;
    super(
      `Van varios intentos con datos incorrectos. Espere ${espera} y pruebe otra vez. ` +
        'Si no recuerda su contraseña, pida una nueva a quien administra los usuarios.',
    );
  }
}
