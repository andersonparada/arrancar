import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CajaDto } from '../../dto/caja.dto.js';
import type { DependenciasDeCajas } from './dependencias-de-cajas.js';

/** Las cajas que el operador ve (la directa la ven todos), ordenadas por nombre. */
export class ListarCajas {
  constructor(private readonly dependencias: Pick<DependenciasDeCajas, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador): Promise<CajaDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}
