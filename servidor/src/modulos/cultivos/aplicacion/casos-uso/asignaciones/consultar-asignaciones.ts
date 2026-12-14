import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionDto, FiltrosDeAsignaciones, VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import { exigirCostos, type DependenciasDeAsignaciones } from './dependencias-de-asignaciones.js';

type Vista = Pick<VistaDeAsignaciones, 'verCostos'>;

export class ListarAsignaciones {
  constructor(private readonly dependencias: DependenciasDeAsignaciones) {}

  /**
   * Las asignaciones que el operador ve. Es dinero: además de la ruta, exige `costos.ver`.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   */
  ejecutar(operador: Operador, entrada: { filtros: FiltrosDeAsignaciones; vista: Vista }): Promise<AsignacionDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      return consultas.listar(entrada.filtros);
    });
  }
}

export class ObtenerAsignacion {
  constructor(private readonly dependencias: DependenciasDeAsignaciones) {}

  /**
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws RecursoNoEncontrado si no existe o el operador no la ve.
   */
  ejecutar(operador: Operador, entrada: { asignacionId: string; vista: Vista }): Promise<AsignacionDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      return consultas.obtener(entrada.asignacionId);
    });
  }
}
