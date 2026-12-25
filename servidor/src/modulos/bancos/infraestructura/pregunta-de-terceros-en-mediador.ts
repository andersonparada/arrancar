import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { PreguntaDeTerceros } from '../aplicacion/puertos/pregunta-de-terceros.js';

export class PreguntaDeTercerosEnMediador implements PreguntaDeTerceros {
  async conceptosQueLoPiden(operador: Operador, conceptoIds: string[]): Promise<string[]> {
    const respuestas = await mediador.preguntarATodos(operador, 'contabilidad.conceptos_que_piden_tercero', {
      conceptoIds,
    });
    return respuestas.flatMap((respuesta) => respuesta.respuesta?.conceptoIds ?? []);
  }
}
