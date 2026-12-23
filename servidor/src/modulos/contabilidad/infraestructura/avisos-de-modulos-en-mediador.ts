import '../../core/contratos/contabilidad.contratos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { AvisosDeLosModulos } from '../aplicacion/puertos/puertos-de-cierre.js';

/** La pregunta va por el mediador (`preguntarATodos`): Contabilidad no conoce a quienes responden. */
export class AvisosDeLosModulosEnMediador implements AvisosDeLosModulos {
  async delMes(operador: Operador, { desde, hasta }: { desde: string; hasta: string }) {
    const respuestas = await mediador.preguntarATodos(operador, 'contabilidad.revisar_cierre', { desde, hasta });
    return respuestas.flatMap(({ respuesta }) => respuesta ?? []);
  }
}
