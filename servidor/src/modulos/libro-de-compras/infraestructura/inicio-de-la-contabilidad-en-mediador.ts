import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { InicioDeLaContabilidad } from '../aplicacion/puertos/puertos-del-dinero-guardado.js';

export class InicioDeLaContabilidadEnMediador implements InicioDeLaContabilidad {
  async fecha(operador: Operador): Promise<string | null> {
    const respuestas = await mediador.preguntarATodos(operador, 'contabilidad.fecha_de_inicio', {});
    return respuestas.find(({ respuesta }) => respuesta !== null)?.respuesta?.fecha ?? null;
  }
}
