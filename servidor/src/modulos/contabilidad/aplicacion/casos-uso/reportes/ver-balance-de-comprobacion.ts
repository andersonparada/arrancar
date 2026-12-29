import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  armarBalanceDeComprobacion,
  type BalanceDeComprobacion,
  type ColumnasEnCentavos,
  type FilaDelBalance,
} from '../../../dominio/reportes/balance-de-comprobacion.js';
import { exigirRangoValido } from '../../../dominio/reportes/errores-de-reportes.js';
import type { BalanceDeComprobacionDto, FilaDelBalanceDto } from '../../dto/reporte.dto.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';
import { saldoEnColumnas } from './formato-de-reportes.js';

export interface FiltroDelBalance {
  /** La fecha de corte. */
  hasta: string;
  /** El principio del rango; por omisión, el primero de enero del ejercicio del corte. */
  desde?: string;
  /** Hasta qué nivel de cuentas se muestra; por omisión, todos. */
  nivel?: number;
  /** Con el año cerrado, deja fuera su partida de cierre; por omisión, después del cierre. */
  antesDelCierre?: boolean;
}

type CabeceraDelBalance = Pick<BalanceDeComprobacionDto, 'desde' | 'hasta' | 'ejercicioCerrado' | 'antesDelCierre'>;

const filaDto = ({ cuenta, inicialCentavos, debeCentavos, haberCentavos, finalCentavos }: FilaDelBalance) =>
  ({
    cuentaId: cuenta.id,
    codigo: cuenta.codigo,
    nombre: cuenta.nombre,
    nivel: cuenta.nivel,
    esDeDetalle: cuenta.esDeDetalle,
    saldoInicial: saldoEnColumnas(inicialCentavos),
    debe: deCentavos(debeCentavos),
    haber: deCentavos(haberCentavos),
    saldoFinal: saldoEnColumnas(finalCentavos),
  }) satisfies FilaDelBalanceDto;

const columnasADto = ({ deudorCentavos, acreedorCentavos }: ColumnasEnCentavos) => ({
  deudor: deCentavos(deudorCentavos),
  acreedor: deCentavos(acreedorCentavos),
});

function aDto(balance: BalanceDeComprobacion, cabecera: CabeceraDelBalance): BalanceDeComprobacionDto {
  const { totales } = balance;
  return {
    ...cabecera,
    filas: balance.filas.map(filaDto),
    totales: {
      saldoInicial: columnasADto(totales.saldoInicialEnColumnas),
      debe: deCentavos(totales.debeCentavos),
      haber: deCentavos(totales.haberCentavos),
      saldoFinal: columnasADto(totales.saldoFinalEnColumnas),
    },
    cuadra: balance.cuadra,
  };
}

/**
 * El Balance de comprobación (sumas y saldos) por cuenta y nivel: saldo inicial, Debe, Haber y saldo final, con el
 * cuadre de los totales de las cuentas de detalle (`reportes.ver`).
 */
export class VerBalanceDeComprobacion {
  constructor(private readonly dependencias: Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'saldos'>) {}

  async ejecutar(operador: Operador, filtro: FiltroDelBalance): Promise<BalanceDeComprobacionDto> {
    const rango = { desde: filtro.desde ?? `${filtro.hasta.slice(0, 4)}-01-01`, hasta: filtro.hasta };
    exigirRangoValido(rango.desde, rango.hasta);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.armar(rango, filtro));
  }

  private async armar(
    rango: { desde: string; hasta: string },
    { nivel, antesDelCierre }: FiltroDelBalance,
  ): Promise<BalanceDeComprobacionDto> {
    const { saldos } = this.dependencias;
    const ejercicio = Number(rango.hasta.slice(0, 4));
    const ejercicioCerrado = await saldos.ejercicioCerrado(rango.hasta);
    const antes = ejercicioCerrado && antesDelCierre === true;
    const cuentas = await saldos.cuentas();
    const movimientos = await saldos.movimientos({ rango, ...(antes && { sinCierreDelEjercicio: ejercicio }) });
    const balance = armarBalanceDeComprobacion({ cuentas, movimientos, nivel });
    return aDto(balance, { ...rango, ejercicioCerrado, antesDelCierre: antes });
  }
}
