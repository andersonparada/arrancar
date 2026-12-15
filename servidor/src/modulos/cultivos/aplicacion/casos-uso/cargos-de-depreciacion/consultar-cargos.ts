import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CargoDto, FiltrosDeCargos, VistaDeCargos } from '../../dto/cargo-de-depreciacion.dto.js';
import { exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import type { DependenciasDeCargos } from './dependencias-de-cargos.js';

export class ListarCargosDeDepreciacion {
  constructor(private readonly dependencias: DependenciasDeCargos) {}

  /**
   * Los cargos que el operador ve. Es dinero: además de la ruta, exige `costos.ver`.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   */
  ejecutar(operador: Operador, entrada: { filtros: FiltrosDeCargos; vista: VistaDeCargos }): Promise<CargoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      return consultas.listar(entrada.filtros);
    });
  }
}

export class ObtenerCargoDeDepreciacion {
  constructor(private readonly dependencias: DependenciasDeCargos) {}

  /**
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
   */
  ejecutar(operador: Operador, entrada: { cargoId: string; vista: VistaDeCargos }): Promise<CargoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      return consultas.obtener(entrada.cargoId);
    });
  }
}
