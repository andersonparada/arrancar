import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { SinPermisoDeCostos } from '../../errores-de-costos.js';
import type { CostosDelCicloDto, VistaDeCostos } from '../../dto/labor.dto.js';
import type { DependenciasDeLabores } from './dependencias-de-labores.js';

export class ObtenerCostosDelCiclo {
  constructor(private readonly dependencias: DependenciasDeLabores) {}

  /**
   * El auxiliar de costos del ciclo con su costo real. Es dinero: además de la ruta, el caso de uso exige `costos.ver`.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve.
   */
  ejecutar(
    operador: Operador,
    entrada: { cicloId: string; vista: Pick<VistaDeCostos, 'verCostos'> },
  ): Promise<CostosDelCicloDto> {
    const { unidadDeTrabajo, auxiliar } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!entrada.vista.verCostos) throw new SinPermisoDeCostos();
      return auxiliar.deCiclo(entrada.cicloId);
    });
  }
}
