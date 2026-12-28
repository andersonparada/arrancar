import '../../core/contratos/contabilidad.contratos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { InicioContableDeGanaderia } from '../aplicacion/puertos/inicio-contable.js';

/** Pregunta a Contabilidad por el mediador (`preguntarATodos`): apagada no responde y no hay fecha que comparar. */
export class InicioContableDeGanaderiaEnMediador implements InicioContableDeGanaderia {
  async fecha(operador: Operador): Promise<string | null> {
    const respuestas = await mediador.preguntarATodos(operador, 'contabilidad.fecha_de_inicio', {});
    return respuestas.find(({ respuesta }) => respuesta !== null)?.respuesta?.fecha ?? null;
  }
}
