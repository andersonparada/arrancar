import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { notasDeSuperficie } from '../../../dominio/avisos-de-porciones.js';
import { agruparSuperficie } from '../../../dominio/superficie-por-localidad-y-uso.js';
import type { ReporteDeSuperficieDto } from '../../dto/reportes.dto.js';
import { fechaOHoy, type DependenciasDeReportes } from './dependencias-de-reportes.js';

export interface FiltroDeSuperficie {
  /** Por omisión, hoy. */
  fecha?: string;
  localidadId?: string;
  uso?: string;
}

export class ReporteDeSuperficie {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /**
   * La superficie de las parcelas activas sin subparcelas (para no contar dos veces), por localidad y uso, con la
   * medición vigente y el uso de la fecha; cada localidad cierra con su total.
   */
  ejecutar(operador: Operador, filtro: FiltroDeSuperficie): Promise<ReporteDeSuperficieDto> {
    const { unidadDeTrabajo, configuracion, lecturasDeParcelas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fecha = await fechaOHoy(this.dependencias, operador, filtro.fecha);
      const hojas = await lecturasDeParcelas.hojasDeSuperficie({ ...filtro, fecha });
      return {
        soloLocalidadesAsignadas: await lecturasDeParcelas.alcanceLimitado(),
        fecha,
        filas: agruparSuperficie(hojas, await configuracion.factores(operador)),
        notas: notasDeSuperficie(await lecturasDeParcelas.madresConHijasSinMedicion({ ...filtro, fecha })),
      };
    });
  }
}
