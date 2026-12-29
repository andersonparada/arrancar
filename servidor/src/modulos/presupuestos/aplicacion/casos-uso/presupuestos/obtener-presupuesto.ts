import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PresupuestoConRenglonesDto } from '../../dto/presupuesto.dto.js';
import type { DependenciasDePresupuestos } from './dependencias-de-presupuestos.js';

export class ObtenerPresupuesto {
  constructor(private readonly dependencias: DependenciasDePresupuestos) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, presupuestoId: string): Promise<PresupuestoConRenglonesDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(presupuestoId));
  }
}
