import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  DiagnosticoDto,
  FiltroDeEventosDeReproduccion,
  FiltroDePartos,
  PartoDto,
  ServicioDto,
} from '../../dto/reproduccion.dto.js';
import type { DependenciasDeReproduccion } from './dependencias-de-reproduccion.js';

type Lectura = 'unidadDeTrabajo' | 'consultasDeServicios' | 'consultasDeDiagnosticos' | 'consultasDePartos';

export class ListarServicios {
  constructor(private readonly dependencias: Pick<DependenciasDeReproduccion, Lectura>) {}

  /** Del más reciente al más antiguo, según el filtro. */
  ejecutar(operador: Operador, filtro: FiltroDeEventosDeReproduccion): Promise<ServicioDto[]> {
    const { unidadDeTrabajo, consultasDeServicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultasDeServicios.listar(filtro));
  }
}

export class ObtenerServicio {
  constructor(private readonly dependencias: Pick<DependenciasDeReproduccion, Lectura>) {}

  /** @throws RecursoNoEncontrado si no existe o no se ve. */
  ejecutar(operador: Operador, servicioId: string): Promise<ServicioDto> {
    const { unidadDeTrabajo, consultasDeServicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultasDeServicios.obtener(servicioId));
  }
}

export class ListarDiagnosticos {
  constructor(private readonly dependencias: Pick<DependenciasDeReproduccion, Lectura>) {}

  /** Del más reciente al más antiguo, según el filtro. */
  ejecutar(operador: Operador, filtro: FiltroDeEventosDeReproduccion): Promise<DiagnosticoDto[]> {
    const { unidadDeTrabajo, consultasDeDiagnosticos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultasDeDiagnosticos.listar(filtro));
  }
}

export class ObtenerDiagnostico {
  constructor(private readonly dependencias: Pick<DependenciasDeReproduccion, Lectura>) {}

  /** @throws RecursoNoEncontrado si no existe o no se ve. */
  ejecutar(operador: Operador, diagnosticoId: string): Promise<DiagnosticoDto> {
    const { unidadDeTrabajo, consultasDeDiagnosticos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultasDeDiagnosticos.obtener(diagnosticoId));
  }
}

export class ListarPartos {
  constructor(private readonly dependencias: Pick<DependenciasDeReproduccion, Lectura>) {}

  /** Del más reciente al más antiguo, según el filtro (vigentes y anulados). */
  ejecutar(operador: Operador, filtro: FiltroDePartos): Promise<PartoDto[]> {
    const { unidadDeTrabajo, consultasDePartos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultasDePartos.listar(filtro));
  }
}

export class ObtenerParto {
  constructor(private readonly dependencias: Pick<DependenciasDeReproduccion, Lectura>) {}

  /** @throws RecursoNoEncontrado si no existe o no se ve. */
  ejecutar(operador: Operador, partoId: string): Promise<PartoDto> {
    const { unidadDeTrabajo, consultasDePartos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultasDePartos.obtener(partoId));
  }
}
