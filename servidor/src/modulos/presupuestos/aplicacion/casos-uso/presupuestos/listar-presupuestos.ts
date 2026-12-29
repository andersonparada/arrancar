import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PresupuestoDto } from '../../dto/presupuesto.dto.js';
import type { DependenciasDePresupuestos } from './dependencias-de-presupuestos.js';

export class ListarPresupuestos {
  constructor(private readonly dependencias: DependenciasDePresupuestos) {}

  ejecutar(operador: Operador): Promise<PresupuestoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}
