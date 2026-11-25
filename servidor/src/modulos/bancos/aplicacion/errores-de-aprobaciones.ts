import { RecursoEnUso } from '../../core/compartido/aplicacion/errores.js';
import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { montoLegible } from '../../core/compartido/dominio/monto-legible.js';

/** Lo que el cliente necesita para ofrecer «Enviar como solicitud». */
export interface DetallesDeAprobacion {
  aprobadores: 1 | 2;
  /** La suma que decidió el nivel (el monto más lo ya pagado o pedido al mismo beneficiario), con dos decimales. */
  acumulado: string;
  /** El nivel alcanzado (1 o 2). */
  nivel: number;
}

/**
 * El pago pide aprobación: no se registra directo, se envía como solicitud (HTTP 409). Es un conflicto con el estado de
 * la empresa (sus variables de aprobación), no un dato mal escrito.
 */
export class RequiereAprobacion extends RecursoEnUso {
  override readonly codigo = 'requiere_aprobacion';

  constructor(detalles: DetallesDeAprobacion) {
    const personas = detalles.aprobadores === 1 ? 'la aprobación de otra persona' : 'la aprobación de dos personas';
    super(
      `Este pago, con lo ya pagado o pedido al mismo beneficiario (${montoLegible(detalles.acumulado)}), necesita ${personas}. Envíelo como solicitud.`,
      detalles,
    );
  }
}

/** Corregir la nota la dejaría pidiendo aprobación: se anula y se solicita otra (Q-A8). */
export class CorreccionRequiereAprobacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'correccion_requiere_aprobacion';

  constructor() {
    super(
      'Con este cambio la nota pediría aprobación. Anúlela y solicite otra: el monto no sube, ni el beneficiario cambia, de una nota aprobada.',
    );
  }
}

/** No tiene sentido solicitar lo que se puede registrar directo. */
export class NoRequiereAprobacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'no_requiere_aprobacion';

  constructor() {
    super('Este pago no necesita aprobación: regístrelo directamente.');
  }
}
