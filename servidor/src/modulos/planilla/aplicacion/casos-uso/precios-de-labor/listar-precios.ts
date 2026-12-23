import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PrecioDeLaborDto } from '../../dto/labor.dto.js';
import type { DependenciasDePrecios } from './dependencias-de-precios.js';

export class ListarPreciosDeLabor {
  constructor(private readonly dependencias: DependenciasDePrecios) {}

  /** El historial, también lo anulado; de una forma o de todas. La ruta exige `precios-de-labor.ver`. */
  ejecutar(operador: Operador, formaDeLaborId: string | null): Promise<PrecioDeLaborDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.dependencias.precios.listar(formaDeLaborId));
  }
}
