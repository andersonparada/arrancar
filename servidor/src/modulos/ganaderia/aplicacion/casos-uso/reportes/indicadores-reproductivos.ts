import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Especie } from '../../../dominio/especies.js';
import { exigirPeriodo } from '../../../dominio/errores-de-reportes.js';
import {
  armarIndicadoresDelHato,
  type HembraParaIndicadores,
  type IndicadoresDelHato,
} from '../../../dominio/indicadores-del-hato.js';
import { umbralesDeLaEspecie } from '../animales/referencias-del-animal.js';
import { fincasDelReporte, type DependenciasDeReportes, type ReporteDeGanaderia } from './dependencias-de-reportes.js';

export interface FiltroDeIndicadores {
  desde: string;
  hasta: string;
  localidadId?: string | undefined;
}

export interface IndicadoresReproductivosDto extends IndicadoresDelHato {
  soloFincasAsignadas: boolean;
}

/** Desde cuántos meses cuenta como vientre una novilla de cada especie que aparece (reemplazo más los meses extra). */
async function mesesParaVientre(
  { configuracion }: DependenciasDeReportes,
  operador: Operador,
  hembras: readonly HembraParaIndicadores[],
): Promise<Map<Especie, number | null>> {
  const extra = await configuracion.mesesExtraParaVientre(operador);
  const meses = new Map<Especie, number | null>();
  for (const especie of new Set(hembras.map((hembra) => hembra.especie))) {
    const { mesesHembraDeReemplazo } = await umbralesDeLaEspecie(configuracion, operador, especie);
    meses.set(especie, mesesHembraDeReemplazo === null ? null : mesesHembraDeReemplazo + extra);
  }
  return meses;
}

/** Reporte «Indicadores reproductivos» (§13): natalidad sobre los vientres promedio, intervalo entre partos, días abiertos y más, por especie. */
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
      const hembras = await consultas.hembrasParaIndicadores(filtro);
      const { desde, hasta } = filtro;
      return {
        ...armarIndicadoresDelHato({
          ...{
            hembras,
            desde,
            hasta,
            fincas: new Set(fincas.keys()),
            filtraPorFinca: filtro.localidadId !== undefined,
            mesesParaVientre: await mesesParaVientre(this.dependencias, operador, hembras),
          },
          incluirEnSociedad: await this.dependencias.configuracion.incluirEnSociedadEnIndicadores(operador),
        }),
        soloFincasAsignadas: await consultas.alcanceLimitado(),
      };
    });
  }
}
