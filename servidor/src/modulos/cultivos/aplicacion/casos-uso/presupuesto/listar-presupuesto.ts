import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RenglonDePresupuestoDto } from '../../dto/presupuesto.dto.js';
import type { DependenciasDePresupuesto } from './dependencias-de-presupuesto.js';

export class ListarPresupuesto {
  constructor(private readonly dependencias: DependenciasDePresupuesto) {}

  /** @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve. */
  ejecutar(operador: Operador, cicloId: string): Promise<RenglonDePresupuestoDto[]> {
    const { unidadDeTrabajo, consultasDeCiclos, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await consultasDeCiclos.obtener(cicloId);
      return consultas.listar(cicloId);
    });
  }
}
