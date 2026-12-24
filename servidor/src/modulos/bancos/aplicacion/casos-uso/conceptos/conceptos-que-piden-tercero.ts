import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PreguntaDeTerceros } from '../../puertos/pregunta-de-terceros.js';
import type { ListarConceptos } from './listar-conceptos.js';

/**
 * Los conceptos con los que conviene indicar el cliente, proveedor u otro, porque su cuenta contable lo pide
 * (CT-TER-B). Solo sirve para sugerirlo: nunca impide guardar.
 */
export class ConceptosQuePidenTercero {
  constructor(
    private readonly listar: ListarConceptos,
    private readonly pregunta: PreguntaDeTerceros,
  ) {}

  async ejecutar(operador: Operador): Promise<{ conceptoIds: string[] }> {
    const conceptos = await this.listar.ejecutar(operador);
    const ids = conceptos.map(({ id }) => id);
    return { conceptoIds: await this.pregunta.conceptosQueLoPiden(operador, ids) };
  }
}
