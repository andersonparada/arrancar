import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import {
  ROLES_DE_OTROS_INGRESOS_DE_SUBPRODUCTOS,
  type EnlacesDeOtrosIngresos,
} from '../aplicacion/puertos/cosechas.js';

/**
 * Pregunta a Contabilidad por el mediador (`preguntarATodos`): este módulo no la conoce. Sin Contabilidad activa no hay
 * respuesta y no falta nada; con ella, basta que uno de los dos roles tenga enlace.
 */
export class EnlacesDeOtrosIngresosEnMediador implements EnlacesDeOtrosIngresos {
  async rolesPorEnlazar(operador: Operador): Promise<string[]> {
    const roles = [...ROLES_DE_OTROS_INGRESOS_DE_SUBPRODUCTOS];
    const respuestas = await mediador.preguntarATodos(operador, 'contabilidad.roles_con_enlace', { roles });
    if (respuestas.length === 0) return [];
    return respuestas.some(({ respuesta }) => respuesta.conEnlace.length > 0) ? [] : roles;
  }
}
