import { RecursoDuplicado, RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El ISR mensual por facturación es del régimen opcional simplificado; la empresa no está en él ese mes. */
export class IsrMensualNoAplica extends ReglaDeNegocioInfringida {
  readonly codigo = 'isr_mensual_no_aplica';

  constructor() {
    super(
      'La empresa no está en el régimen opcional simplificado del ISR en ese mes: no hay ISR mensual que pagar aquí.',
    );
  }
}

/** Ese mes ya está marcado como pagado: se anula la marca antes de volver a marcarlo. */
export class IsrMensualYaPagado extends RecursoDuplicado {
  override readonly codigo = 'isr_mensual_ya_pagado';

  constructor() {
    super('Ese mes ya está marcado como pagado. Anule la marca si necesita volver a marcarlo.');
  }
}

export class PagoDeIsrNoEncontrado extends RecursoNoEncontrado {
  constructor() {
    super('El pago del ISR de ese mes');
  }
}
