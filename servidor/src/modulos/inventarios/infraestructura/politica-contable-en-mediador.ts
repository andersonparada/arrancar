import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { PoliticaContableDeInventarios } from '../aplicacion/puertos/politica-contable-de-inventarios.js';

export class PoliticaContableEnMediador implements PoliticaContableDeInventarios {
  async ajusteDeLoSalido(operador: Operador): Promise<'segun_destino' | 'costo_de_ventas' | null> {
    const [respuesta] = await mediador.preguntarATodos(operador, 'contabilidad.politica_de_inventarios', {});
    return respuesta?.respuesta.ajusteDeLoSalido ?? null;
  }
}
