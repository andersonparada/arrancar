import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { CorteSinCerrar, RangoDeReporteInvalido } from '../../../dominio/errores-de-reportes.js';
import {
  cuotasPorActivoYMes,
  totalesDeCuotas,
  type CuotaParaReporte,
  type CuotasDeActivoEnUnMes,
  type TotalDeCuotas,
} from '../../../dominio/reportes/totales-de-cuotas.js';
import type {
  DepreciacionDelPeriodoDto,
  FilaDeCuotasDto,
  TotalDeCuotasDto,
} from '../../dto/reportes-de-periodo.dto.js';
import { ultimoMesCerradoOError } from './corte-del-reporte.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

export interface FiltroDeDepreciacion {
  /** Primer mes (`aaaa-mm-01`). */
  desde: string;
  /** Último mes (`aaaa-mm-01`): debe estar cerrado. */
  hasta: string;
  libro?: 'contable' | 'fiscal';
}

const totalADto = ({ nombre, contableCentavos, fiscalCentavos }: TotalDeCuotas): TotalDeCuotasDto => ({
  nombre,
  contable: deCentavos(contableCentavos),
  fiscal: deCentavos(fiscalCentavos),
});

const filaADto = (fila: CuotasDeActivoEnUnMes): FilaDeCuotasDto => ({
  ...{ activoId: fila.activoId, codigo: fila.codigo, descripcion: fila.descripcion },
  ...{ claseNombre: fila.claseNombre, periodo: fila.periodo, ocioso: fila.ocioso },
  contable: deCentavos(fila.contableCentavos),
  fiscal: deCentavos(fila.fiscalCentavos),
});

function armarReporte(filtro: FiltroDeDepreciacion, cuotas: readonly CuotaParaReporte[]): DepreciacionDelPeriodoDto {
  const totales = totalesDeCuotas(cuotas);
  return {
    desde: filtro.desde,
    hasta: filtro.hasta,
    libro: filtro.libro ?? 'ambos',
    filas: cuotasPorActivoYMes(cuotas).map(filaADto),
    porClase: totales.porClase.map(totalADto),
    porLocalidad: totales.porLocalidad.map(totalADto),
    porDepartamento: totales.porDepartamento.map(totalADto),
    total: { contable: deCentavos(totales.contableCentavos), fiscal: deCentavos(totales.fiscalCentavos) },
    cuotaFiscalDeBienesOciosos: deCentavos(totales.fiscalDeOciososCentavos),
  };
}

/** «Depreciación del período» (§13): las cuotas de los meses cerrados por activo, con totales por centro de costo. */
export class DepreciacionDelPeriodo {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /**
   * @throws RangoDeReporteInvalido si `desde` es posterior a `hasta`.
   * @throws SinMesCerrado o CorteSinCerrar si `hasta` no es un mes cerrado.
   */
  ejecutar(operador: Operador, filtro: FiltroDeDepreciacion): Promise<DepreciacionDelPeriodoDto> {
    const { unidadDeTrabajo, cierres, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (filtro.desde > filtro.hasta) throw new RangoDeReporteInvalido();
      const ultimo = await ultimoMesCerradoOError(cierres);
      if (filtro.hasta > ultimo) throw new CorteSinCerrar(filtro.hasta, ultimo);
      return armarReporte(filtro, await consultas.cuotas(filtro, filtro.libro));
    });
  }
}
