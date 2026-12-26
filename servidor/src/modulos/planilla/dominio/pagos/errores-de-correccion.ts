import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

export class PagoNoCorregible extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_no_corregible';

  constructor() {
    super('Solo se corrige un pago vigente en efectivo que salió del dinero guardado.');
  }
}

export class CorreccionSinCambios extends ReglaDeNegocioInfringida {
  readonly codigo = 'correccion_sin_cambios';

  constructor() {
    super('No cambió nada: escriba la fecha, quién pagó o la firma o huella correcta.');
  }
}
