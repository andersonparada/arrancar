import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltrosDeRepartos, RepartoDto, VistaDeRepartos } from '../../dto/reparto.dto.js';
import { exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import type { DependenciasDeRepartos } from './dependencias-de-repartos.js';

export class ListarRepartos {
  constructor(private readonly dependencias: DependenciasDeRepartos) {}

  /**
   * Los repartos que el operador ve. Es dinero: además de la ruta, exige `costos.ver`.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   */
  ejecutar(operador: Operador, entrada: { filtros: FiltrosDeRepartos; vista: VistaDeRepartos }): Promise<RepartoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      return consultas.listar(entrada.filtros);
    });
  }
}

export class ObtenerReparto {
  constructor(private readonly dependencias: DependenciasDeRepartos) {}

  /**
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
   */
  ejecutar(operador: Operador, entrada: { repartoId: string; vista: VistaDeRepartos }): Promise<RepartoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      return consultas.obtener(entrada.repartoId);
    });
  }
}
