import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/contabilidad.contratos.js';
import type { RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { RolesQueUsanLosModulos } from '../aplicacion/puertos/enlaces.js';

/** Pregunta a los módulos activos qué roles usa ya la empresa por cómo tiene armada su operación. */
export class RolesEnUsoEnMediador implements RolesQueUsanLosModulos {
  async de(operador: Operador): Promise<ReadonlySet<RolDeCuenta>> {
    const respuestas = await mediador.preguntarATodos(operador, 'contabilidad.roles_en_uso', {});
    return new Set(respuestas.flatMap(({ respuesta }) => respuesta));
  }
}
