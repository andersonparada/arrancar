import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AnimalEnRetiroDto } from '../../dto/aplicacion-sanitaria.dto.js';
import type { DependenciasDeReportes, ReporteDeGanaderia } from './dependencias-de-reportes.js';

export interface FiltroDeRetirosVigentes {
  /** Por omisión, hoy. */
  fecha?: string | undefined;
  localidadId?: string | undefined;
}

export interface RetirosVigentesDto {
  fecha: string;
  animales: AnimalEnRetiroDto[];
}

/** Reporte «Retiros vigentes» (§13): los animales en retiro de leche o de carne y hasta cuándo. */
export class RetirosVigentesReporte implements ReporteDeGanaderia<FiltroDeRetirosVigentes, RetirosVigentesDto> {
  constructor(
    private readonly dependencias: Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'reloj' | 'aplicaciones'>,
  ) {}

  ejecutar(operador: Operador, filtro: FiltroDeRetirosVigentes): Promise<RetirosVigentesDto> {
    const { unidadDeTrabajo, reloj, aplicaciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fecha = filtro.fecha ?? (await reloj.hoy(operador));
      const animales = await aplicaciones.enRetiro(
        fecha,
        filtro.localidadId ? { localidadId: filtro.localidadId } : {},
      );
      return { fecha, animales };
    });
  }
}
