import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ReporteDeParcelasIncompletasDto } from '../../dto/reportes.dto.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

export interface FiltroDeParcelasIncompletas {
  localidadId?: string;
}

export class ReporteDeParcelasIncompletas {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /** Las parcelas activas que no tienen inmueble ligado o no tienen una medición vigente: control de datos incompletos. */
  ejecutar(operador: Operador, filtro: FiltroDeParcelasIncompletas): Promise<ReporteDeParcelasIncompletasDto> {
    const { unidadDeTrabajo, lecturasDeParcelas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      soloLocalidadesAsignadas: await lecturasDeParcelas.alcanceLimitado(),
      filas: await lecturasDeParcelas.parcelasIncompletas(filtro.localidadId),
    }));
  }
}
