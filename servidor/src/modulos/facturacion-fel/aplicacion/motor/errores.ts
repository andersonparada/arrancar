import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Otro trabajador tomó la solicitud: este ya no escribe nada. */
export class TomaPerdida extends Error {
  constructor() {
    super('El turno sobre la solicitud ya no es de este trabajador.');
  }
}

export class NadieRegistroLaFactura extends ReglaDeNegocioInfringida {
  readonly codigo = 'factura_sin_registrar';

  constructor() {
    super('Ningún módulo activo registró la factura.');
  }
}
