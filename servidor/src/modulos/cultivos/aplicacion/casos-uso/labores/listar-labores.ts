import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltrosDeLabores, LaborDto, VistaDeCostos } from '../../dto/labor.dto.js';
import type { DependenciasDeLabores } from './dependencias-de-labores.js';
import { laborParaVer } from './recortar-labor.js';

export class ListarLabores {
  constructor(private readonly dependencias: DependenciasDeLabores) {}

  /** Las labores que el operador ve, sin dinero si no tiene `costos.ver`. */
  ejecutar(
    operador: Operador,
    entrada: { filtros: FiltrosDeLabores; vista: Pick<VistaDeCostos, 'verCostos' | 'verDpi'> },
  ): Promise<LaborDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const labores = await consultas.listar(entrada.filtros);
      return labores.map((labor) => laborParaVer(labor, entrada.vista));
    });
  }
}
