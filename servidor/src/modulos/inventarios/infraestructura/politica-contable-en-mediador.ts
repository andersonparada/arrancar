import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  PoliticaContableDeInventarios,
  PoliticasDeAjuste,
} from '../aplicacion/puertos/politica-contable-de-inventarios.js';

export class PoliticaContableEnMediador implements PoliticaContableDeInventarios {
  async deAjustes(operador: Operador): Promise<PoliticasDeAjuste> {
    const [respuesta] = await mediador.preguntarATodos(operador, 'contabilidad.politica_de_inventarios', {});
    return {
      ajusteDeLoSalido: respuesta?.respuesta.ajusteDeLoSalido ?? null,
      ajusteDeLoProducido: respuesta?.respuesta.ajusteDeLoProducido ?? null,
    };
  }
}
