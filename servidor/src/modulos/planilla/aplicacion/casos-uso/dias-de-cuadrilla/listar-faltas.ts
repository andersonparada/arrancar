import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ConsultasDeFaltas, FaltaPorClasificar, FiltroDeFaltas } from '../../puertos/puertos-de-faltas.js';

export class ListarFaltasPorClasificar {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; faltas: ConsultasDeFaltas }) {}

  ejecutar(operador: Operador, filtro: FiltroDeFaltas): Promise<FaltaPorClasificar[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.dependencias.faltas.porClasificar(filtro));
  }
}
