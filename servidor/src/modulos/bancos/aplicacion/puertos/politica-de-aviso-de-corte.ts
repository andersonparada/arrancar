import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Si el saldo inicial en moneda extranjera avisa que su corte no es fin de mes (U-9): configuración de Multimoneda. */
export interface PoliticaDeAvisoDeCorte {
  avisaCorteQueNoEsFinDeMes(operador: Operador): Promise<boolean>;
}
