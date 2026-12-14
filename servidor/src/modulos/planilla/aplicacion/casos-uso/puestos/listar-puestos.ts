import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PuestoDto, VistaDelPuesto } from '../../dto/puesto.dto.js';
import { proyectarMontosDelPuesto } from '../../proyector-de-puestos.js';
import type { DependenciasDePuestos } from './dependencias-de-puestos.js';

export class ListarPuestos {
  constructor(private readonly dependencias: Pick<DependenciasDePuestos, 'unidadDeTrabajo' | 'consultas'>) {}

  /** Los puestos de la empresa por nombre; sin `montos.ver`, sin salarios ni valores. */
  ejecutar(operador: Operador, vista: VistaDelPuesto): Promise<PuestoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      (await consultas.listar()).map((puesto) => proyectarMontosDelPuesto(puesto, vista)),
    );
  }
}
