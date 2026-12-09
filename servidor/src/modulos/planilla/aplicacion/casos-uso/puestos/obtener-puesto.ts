import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PuestoConAvisos, VistaDelPuesto } from '../../dto/puesto.dto.js';
import { puestoConAvisos, type DependenciasDePuestos } from './dependencias-de-puestos.js';

export class ObtenerPuesto {
  constructor(private readonly dependencias: Pick<DependenciasDePuestos, 'unidadDeTrabajo' | 'consultas' | 'avisos'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, puestoId: string, vista: VistaDelPuesto): Promise<PuestoConAvisos> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      puestoConAvisos(this.dependencias, operador, { puestoId, vista }),
    );
  }
}
