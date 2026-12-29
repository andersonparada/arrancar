import { ReglaDeNegocioInfringida } from '../../compartido/dominio/errores.js';

/** Falta (o no sirve) la llave del entorno con que se cifran los secretos. */
export class LlaveDeSecretosNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'llave_de_secretos_no_disponible';

  constructor() {
    super(
      'Falta la llave de cifrado (CLAVE_SECRETOS) en el entorno del servidor: sin ella no se pueden guardar ni usar las contraseñas y credenciales.',
    );
  }
}
