import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { MargenDeMermaDto } from '../../dto/margen-de-merma.dto.js';
import type { DependenciasDeMermas } from './dependencias-de-mermas.js';

export class ListarMargenesDeMerma {
  constructor(private readonly dependencias: DependenciasDeMermas) {}

  ejecutar(operador: Operador): Promise<MargenDeMermaDto[]> {
    const { unidadDeTrabajo, consultasDeMargenes, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => consultasDeMargenes.listar(await reloj.hoy(operador)));
  }
}
