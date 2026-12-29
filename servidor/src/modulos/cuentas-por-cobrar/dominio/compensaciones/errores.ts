import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** El cobro es la mitad de una compensación: solo se deshace desde ella, junto con el pago. */
export class CobroDeCompensacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_de_compensacion';

  constructor(numero: string | null) {
    super(`Es parte de la compensación ${numero ?? ''}. Anúlela desde Compensaciones.`);
  }
}
