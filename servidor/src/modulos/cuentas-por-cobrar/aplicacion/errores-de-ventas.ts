import { AccesoDenegado, OperacionOcupada, RecursoDuplicado } from '../../core/compartido/aplicacion/errores.js';

/** La misma clave de idempotencia llegó con otro contenido: no es un reintento, es otra venta (§4.7, HTTP 409). */
export class ClaveDeIdempotenciaReutilizada extends RecursoDuplicado {
  override readonly codigo: string = 'clave_de_idempotencia_reutilizada';

  constructor(mensaje = 'Esa clave de venta ya se usó con otro contenido: abra una venta nueva.', detalles?: unknown) {
    super(mensaje, detalles);
  }
}

/** El mismo rechazo del Libro de ventas, dicho antes de revisar lo que a la factura ya guardada no le hace falta. */
export class FacturaYaRegistrada extends RecursoDuplicado {
  override readonly codigo = 'documento_repetido';

  constructor(documentoId: string, { mensaje, ventaId }: { mensaje?: string; ventaId?: string } = {}) {
    super(mensaje ?? 'Ese documento ya está registrado en esta empresa.', { documentoId, ventaId });
  }
}

/** Soporte entra a cualquier empresa pero no vende ni entrega en ella (VCJ-8, punto 32). */
export class SuperaccesoNoVende extends AccesoDenegado {
  override readonly codigo = 'superacceso_no_vende';

  constructor() {
    super('Soporte no registra ni entrega ventas: debe hacerlo un usuario de la empresa');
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
