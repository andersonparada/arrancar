import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PeriodoDeReporteInvertido } from '../../../dominio/errores-de-reportes.js';
import type { ReporteDeHistorialDeUsosDto } from '../../dto/reportes.dto.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

export interface FiltroDeHistorialDeUsos {
  desde?: string;
  hasta?: string;
  localidadId?: string;
  uso?: string;
}

export class ReporteDeHistorialDeUsos {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /**
   * Los períodos de uso de cada parcela que se traslapan con el intervalo (todos, si no se da): sirve para los
   * incentivos forestales, la rotación y la auditoría.
   * @throws PeriodoDeReporteInvertido si `desde` es posterior a `hasta`.
   */
  ejecutar(operador: Operador, filtro: FiltroDeHistorialDeUsos): Promise<ReporteDeHistorialDeUsosDto> {
    const { unidadDeTrabajo, lecturasDeParcelas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (filtro.desde && filtro.hasta && filtro.desde > filtro.hasta) throw new PeriodoDeReporteInvertido();
      return {
        soloLocalidadesAsignadas: await lecturasDeParcelas.alcanceLimitado(),
        desde: filtro.desde ?? null,
        hasta: filtro.hasta ?? null,
        filas: await lecturasDeParcelas.historialDeUsos(filtro),
      };
    });
  }
}
