import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { PoliticaDelCostoEnEvento } from '../../../core/contratos/inventarios-costos.contratos.js';

/** Las dos decisiones que viajan congeladas en los eventos de un cambio de costo. */
export type PoliticasDeAjuste = Required<Pick<PoliticaDelCostoEnEvento, 'ajusteDeLoSalido' | 'ajusteDeLoProducido'>>;

/** Lo que Contabilidad decidió sobre la parte ya salida de un cambio de costo; nulos si está apagada. */
export interface PoliticaContableDeInventarios {
  deAjustes(operador: Operador): Promise<PoliticasDeAjuste>;
}
