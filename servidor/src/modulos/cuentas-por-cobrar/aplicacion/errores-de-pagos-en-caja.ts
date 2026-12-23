import { ClaveDeIdempotenciaReutilizada } from './errores-de-ventas.js';

/** La clave de un pago llegó con otro contenido o de otra persona (§4.7, HTTP 409); no revela el pago anterior. */
export class PagoYaRegistradoConOtrosDatos extends ClaveDeIdempotenciaReutilizada {
  constructor() {
    super('Este pago ya se registró con otros datos. Revise los pagos del turno antes de cobrar de nuevo');
  }
}
