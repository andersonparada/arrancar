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
  /** El operador no ve todas las fincas: el encabezado dice «Solo las fincas asignadas» (§13). */
  soloFincasAsignadas: boolean;
}

/** Reporte «Retiros vigentes» (§13): los animales en retiro de leche o de carne y hasta cuándo. */
export class RetirosVigentesReporte implements ReporteDeGanaderia<FiltroDeRetirosVigentes, RetirosVigentesDto> {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeReportes,
      'unidadDeTrabajo' | 'reloj' | 'aplicaciones' | 'consultas'
    >,
  ) {}

  ejecutar(operador: Operador, filtro: FiltroDeRetirosVigentes): Promise<RetirosVigentesDto> {
    const { unidadDeTrabajo, reloj, aplicaciones, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fecha = filtro.fecha ?? (await reloj.hoy(operador));
      const enRetiro = await aplicaciones.enRetiro(
        fecha,
        filtro.localidadId ? { localidadId: filtro.localidadId } : {},
      );
      // Este reporte es de leche y de carne: un lote que solo aparta huevos no entra.
      const animales = enRetiro.filter((a) => a.retiroDeLecheHasta ?? a.retiroDeCarneHasta);
      return { fecha, animales, soloFincasAsignadas: await consultas.alcanceLimitado() };
    });
  }
}
