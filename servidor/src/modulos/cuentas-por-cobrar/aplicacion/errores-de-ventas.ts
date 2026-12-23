import { OperacionOcupada, RecursoDuplicado } from '../../core/compartido/aplicacion/errores.js';

/** La misma clave de idempotencia llegó con otro contenido: no es un reintento, es otra venta (§4.7, HTTP 409). */
export class ClaveDeIdempotenciaReutilizada extends RecursoDuplicado {
  override readonly codigo: string = 'clave_de_idempotencia_reutilizada';

  constructor(mensaje = 'Esa clave de venta ya se usó con otro contenido: abra una venta nueva.') {
    super(mensaje);
  }
}

/** La numeración cambió mientras se vendía y no se pudo elegir una estable (§25.4, HTTP 409). */
export class NumeracionCambiada extends OperacionOcupada {
  override readonly codigo: string = 'numeracion_cambiada';

  constructor() {
    super('La numeración cambió mientras se guardaba; intente de nuevo.');
  }
}

/**
 * Señal interna: otra transacción guardó la misma venta (la misma clave) mientras esta trabajaba. Deshace todo lo de
 * esta, incluido el número que tomó, y el caso de uso responde con la venta ya creada.
 */
export class ClaveYaGuardada extends Error {
  constructor() {
    super('La clave de idempotencia ya estaba guardada.');
  }
}
