import { RecursoEnUso } from '../../../../core/compartido/aplicacion/errores.js';

/** HTTP 409: la pantalla pide confirmar y repite el envío con `confirmaReemplazo`. */
export class MedicionReemplazaPlano extends RecursoEnUso {
  override readonly codigo: string = 'medicion_reemplaza_plano';

  constructor() {
    super(
      'La medición que rige es de escritura o de plano de agrimensor: confirme que quiere reemplazarla por una menos exacta.',
    );
  }
}
