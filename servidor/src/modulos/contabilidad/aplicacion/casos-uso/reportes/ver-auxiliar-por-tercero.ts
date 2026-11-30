import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ReporteDemasiadoGrande, exigirRangoValido } from '../../../dominio/reportes/errores-de-reportes.js';
import { conSaldoCorrido } from '../../../dominio/reportes/saldo-corrido.js';
import type { AuxiliarDeTerceroDto, AuxiliarPorTerceroDto } from '../../dto/reporte.dto.js';
import type { LineaDeLibro, RangoDeFechas, SaldoDeTercero } from '../../puertos/puertos-de-reportes.js';
import { TOPE_DE_LINEAS_DEL_REPORTE, type DependenciasDeReportes } from './dependencias-de-reportes.js';
import { movimientoDeLibro, sumasDe } from './formato-de-reportes.js';

export interface FiltroDelAuxiliar extends RangoDeFechas {
  cuentaId: string;
  terceroId?: string;
}

function auxiliarDeTercero(saldo: SaldoDeTercero, lineas: readonly LineaDeLibro[]): AuxiliarDeTerceroDto {
  const { movimientos, saldoFinalCentavos } = conSaldoCorrido(saldo.inicialCentavos, lineas);
  const { debeCentavos, haberCentavos } = sumasDe(lineas);
  return {
    terceroId: saldo.terceroId,
    nombre: saldo.nombre,
    saldoAnterior: deCentavos(saldo.inicialCentavos),
    movimientos: movimientos.map((movimiento) => ({
      ...movimientoDeLibro(movimiento),
      terceroId: saldo.terceroId,
    })),
    debe: deCentavos(debeCentavos),
    haber: deCentavos(haberCentavos),
    saldoFinal: deCentavos(saldoFinalCentavos),
  };
}

const conSaldoOMovimiento = ({ inicialCentavos, debeCentavos, haberCentavos }: SaldoDeTercero) =>
  inicialCentavos !== 0 || debeCentavos !== 0 || haberCentavos !== 0;

/**
 * El auxiliar por tercero de una cuenta: por tercero, el saldo anterior, sus movimientos del rango con saldo corrido
 * y el saldo final. Solo cuentan las líneas que llevan tercero (`reportes.ver`).
 */
export class VerAuxiliarPorTercero {
  constructor(private readonly dependencias: Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'saldos' | 'auxiliar'>) {}

  async ejecutar(operador: Operador, filtro: FiltroDelAuxiliar): Promise<AuxiliarPorTerceroDto> {
    exigirRangoValido(filtro.desde, filtro.hasta);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.armar(filtro));
  }

  private async armar(filtro: FiltroDelAuxiliar): Promise<AuxiliarPorTerceroDto> {
    const cuenta = (await this.dependencias.saldos.cuentas()).find(({ id }) => id === filtro.cuentaId);
    if (!cuenta) throw new RecursoNoEncontrado('La cuenta');
    const terceros = await this.detalleDe(filtro);
    const total = terceros.reduce((suma, { saldoFinal }) => suma + aCentavos(saldoFinal), 0);
    return {
      cuentaId: cuenta.id,
      cuentaCodigo: cuenta.codigo,
      cuentaNombre: cuenta.nombre,
      terceros,
      saldoFinal: deCentavos(total),
    };
  }

  private async detalleDe(filtro: FiltroDelAuxiliar): Promise<AuxiliarDeTerceroDto[]> {
    const { auxiliar } = this.dependencias;
    const { cuentaId, terceroId } = filtro;
    const rango = { desde: filtro.desde, hasta: filtro.hasta };
    const saldos = (await auxiliar.saldos({ rango, cuentaId, terceroId })).filter(conSaldoOMovimiento);
    const terceroIds = saldos.map((saldo) => saldo.terceroId);
    const lineas = await auxiliar.lineas({ rango, cuentaId, terceroIds, tope: TOPE_DE_LINEAS_DEL_REPORTE });
    if (lineas.length > TOPE_DE_LINEAS_DEL_REPORTE) throw new ReporteDemasiadoGrande(TOPE_DE_LINEAS_DEL_REPORTE);
    return saldos.map((saldo) =>
      auxiliarDeTercero(
        saldo,
        lineas.filter((linea) => linea.terceroId === saldo.terceroId),
      ),
    );
  }
}
