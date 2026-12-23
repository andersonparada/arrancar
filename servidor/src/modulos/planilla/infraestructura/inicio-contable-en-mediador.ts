import '../../core/contratos/contabilidad.contratos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { InicioContable } from '../aplicacion/puertos/puertos-de-descuentos.js';

/** Pregunta a Contabilidad por el mediador; sin ella activa (o sin inicio) no hay fecha que comparar. */
export class InicioContableEnMediador implements InicioContable {
  async fecha(operador: Operador): Promise<string | null> {
    const respuestas = await mediador.preguntarATodos(operador, 'contabilidad.fecha_de_inicio', {});
    return respuestas.find(({ respuesta }) => respuesta !== null)?.respuesta?.fecha ?? null;
  }
}
