import '../../core/contratos/contabilidad.contratos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { BasesFiscalesDeLosModulos } from '../aplicacion/puertos/puertos-de-ejercicios.js';

/** La pregunta va por el mediador: Contabilidad no conoce a quienes responden. */
export class BasesFiscalesEnMediador implements BasesFiscalesDeLosModulos {
  async aLaFecha(operador: Operador, fecha: string) {
    const pregunta = 'contabilidad.bases_fiscales_y_contables';
    const respuestas = await mediador.preguntarATodos(operador, pregunta, { fecha });
    return respuestas.flatMap(({ respuesta }) => respuesta?.activos ?? []);
  }
}
