import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirPeriodo } from '../../../dominio/errores-de-reportes.js';
import { armarIndicadoresDelHato, type IndicadoresDelHato } from '../../../dominio/indicadores-del-hato.js';
import { fincasDelReporte, type DependenciasDeReportes, type ReporteDeGanaderia } from './dependencias-de-reportes.js';

export interface FiltroDeIndicadores {
  desde: string;
  hasta: string;
  localidadId?: string | undefined;
}

export interface IndicadoresReproductivosDto extends IndicadoresDelHato {
  soloFincasAsignadas: boolean;
}

/** Reporte «Indicadores reproductivos» (§13): natalidad, intervalo entre partos, días abiertos y más, por especie. */
export class IndicadoresReproductivosReporte implements ReporteDeGanaderia<
  FiltroDeIndicadores,
  IndicadoresReproductivosDto
> {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  ejecutar(operador: Operador, filtro: FiltroDeIndicadores): Promise<IndicadoresReproductivosDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirPeriodo(filtro.desde, filtro.hasta);
      const fincas = await fincasDelReporte(this.dependencias, filtro.localidadId);
      const hembras = (await consultas.hembrasParaIndicadores(filtro)).filter((hembra) =>
        hembra.localidadIds.some((id) => fincas.has(id)),
      );
      return {
        ...armarIndicadoresDelHato({ hembras, desde: filtro.desde, hasta: filtro.hasta }),
        soloFincasAsignadas: await consultas.alcanceLimitado(),
      };
    });
  }
}
