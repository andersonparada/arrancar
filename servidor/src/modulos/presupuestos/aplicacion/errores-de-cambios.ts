import { RecursoDuplicado } from '../../core/compartido/aplicacion/errores.js';

/** La misma clave de idempotencia llegó con otro contenido: no es un reintento, es otro cambio (HTTP 409). */
export class ClaveDeCambioReutilizada extends RecursoDuplicado {
  override readonly codigo = 'clave_de_idempotencia_reutilizada';

  constructor() {
    super('Ese cambio ya se envió con otros datos. Revise el historial.');
  }
}
