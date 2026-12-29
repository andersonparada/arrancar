import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RenglonDto } from '../../dto/presupuesto.dto.js';
import { presupuestoExistente, type DependenciasDePresupuestos } from '../presupuestos/dependencias-de-presupuestos.js';

export class ListarRenglones {
  constructor(private readonly dependencias: DependenciasDePresupuestos) {}

  /** @throws RecursoNoEncontrado si el presupuesto no existe o no es de la empresa. */
  ejecutar(operador: Operador, presupuestoId: string): Promise<RenglonDto[]> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await presupuestoExistente(repositorio, presupuestoId);
      return consultas.renglones(presupuestoId);
    });
  }
}
