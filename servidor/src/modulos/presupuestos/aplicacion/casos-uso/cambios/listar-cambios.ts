import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CambioDto } from '../../dto/presupuesto.dto.js';
import { presupuestoExistente, type DependenciasDePresupuestos } from '../presupuestos/dependencias-de-presupuestos.js';

export class ListarCambios {
  constructor(private readonly dependencias: DependenciasDePresupuestos) {}

  /** El historial, del más antiguo al más nuevo. @throws RecursoNoEncontrado. */
  ejecutar(operador: Operador, presupuestoId: string): Promise<CambioDto[]> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await presupuestoExistente(repositorio, presupuestoId);
      return consultas.cambios(presupuestoId);
    });
  }
}
