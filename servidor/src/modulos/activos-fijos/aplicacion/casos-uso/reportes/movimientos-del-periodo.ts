import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { RangoDeReporteInvalido } from '../../../dominio/errores-de-reportes.js';
import type { MovimientoDto, MovimientosDelPeriodoDto } from '../../dto/reportes-de-periodo.dto.js';
import type { MovimientoDeActivo, TipoDeMovimiento } from '../../puertos/consultas-de-reportes.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

export interface FiltroDeMovimientos {
  /** Primer día (`aaaa-mm-dd`). */
  desde: string;
  /** Último día (`aaaa-mm-dd`). */
  hasta: string;
  tipo?: TipoDeMovimiento;
}

const dineroONulo = (centavos: number | null): string | null => (centavos === null ? null : deCentavos(centavos));

function movimientoADto(movimiento: MovimientoDeActivo): MovimientoDto {
  const { tipo, fecha, activoId, codigo, descripcion, detalle } = movimiento;
  return {
    ...{ tipo, fecha, activoId, codigo, descripcion, detalle },
    monto: dineroONulo(movimiento.montoCentavos),
    costoFiscal: dineroONulo(movimiento.costoFiscalCentavos),
    precio: dineroONulo(movimiento.precioCentavos),
    resultadoContable: dineroONulo(movimiento.resultadoContableCentavos),
    resultadoFiscal: dineroONulo(movimiento.resultadoFiscalCentavos),
  };
}

/** «Movimientos del período» (§13, A1): altas, costos, mejoras, matrículas, traslados, bajas y ventas con sus resultados. */
export class MovimientosDelPeriodo {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /** @throws RangoDeReporteInvalido si `desde` es posterior a `hasta`. */
  ejecutar(operador: Operador, filtro: FiltroDeMovimientos): Promise<MovimientosDelPeriodoDto> {
    const { unidadDeTrabajo, consultas, cargaInicial } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (filtro.desde > filtro.hasta) throw new RangoDeReporteInvalido();
      const { fechaDeInicio } = await cargaInicial.obtener(operador);
      const periodo = { desde: filtro.desde, hasta: filtro.hasta, fechaDeInicio };
      const movimientos = await consultas.movimientos(periodo, filtro.tipo);
      return { desde: filtro.desde, hasta: filtro.hasta, filas: movimientos.map(movimientoADto) };
    });
  }
}
