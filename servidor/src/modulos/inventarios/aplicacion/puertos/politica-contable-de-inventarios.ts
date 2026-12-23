import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Lo que Contabilidad decidió sobre la parte ya salida de un flete o rebaja; nulo si está apagada. */
export interface PoliticaContableDeInventarios {
  ajusteDeLoSalido(operador: Operador): Promise<'segun_destino' | 'costo_de_ventas' | null>;
}
