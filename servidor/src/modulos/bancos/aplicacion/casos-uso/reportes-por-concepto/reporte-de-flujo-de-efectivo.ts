import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { armarFlujoDeEfectivo } from '../../calculo-de-flujo-de-efectivo.js';
import { aCentavos, deCentavos } from '../../../dominio/centavos.js';
import type {
  FiltroDeTotalesPorConcepto,
  ReporteDeFlujoDeEfectivoDto,
  SaldosDelRango,
} from '../../dto/reportes-por-concepto.dto.js';
import { revaluarElEfectivo } from '../../revaluacion-del-efectivo.js';
import type { DependenciasDeReportesPorConcepto } from './dependencias-de-reportes-por-concepto.js';

export interface FiltroDelFlujoDeEfectivo {
  desde: string;
  hasta: string;
  /** Sin cuenta, son todas las de la empresa. */
  cuentaBancariaId?: string;
}

/**
 * El flujo de efectivo (método directo) de un rango, en quetzales: lecturas agregadas, sin recorrer movimientos y sin
 * las tarjetas de crédito (pasivo financiero: su pago es la pata de la cuenta monetaria). Las cuentas en moneda
 * extranjera entran por el equivalente que guardó cada movimiento; sus saldos de apertura y cierre se llevan al tipo de
 * cada fecha y la diferencia es la línea «Efecto de las variaciones en el tipo de cambio». Las reglas de cada línea y el
 * control de cuadre están en `armarFlujoDeEfectivo`.
 */
export class ReporteDeFlujoDeEfectivo {
  constructor(private readonly dependencias: DependenciasDeReportesPorConcepto) {}

  ejecutar(operador: Operador, filtro: FiltroDelFlujoDeEfectivo): Promise<ReporteDeFlujoDeEfectivoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (filtro.cuentaBancariaId) await consultas.exigirCuenta(filtro.cuentaBancariaId);
      const sinTarjetas = { ...filtro, sinTarjetas: true };
      const totales = await consultas.totalesPorConcepto(sinTarjetas);
      const { saldos, efecto } = await this.saldosAlTipoDeCierre(operador, sinTarjetas);
      const { desde, hasta, cuentaBancariaId = null } = filtro;
      return armarFlujoDeEfectivo(totales, saldos, { desde, hasta, cuentaBancariaId, efectoDelTipoDeCambio: efecto });
    });
  }

  /**
   * Los saldos en quetzales (a lo que costaron) llevados al tipo de cierre de cada fecha, y el efecto del tipo de cambio.
   * @throws TipoDeCambioNoDisponible si una moneda con saldo no tiene tipo utilizable.
   */
  private async saldosAlTipoDeCierre(
    operador: Operador,
    filtro: FiltroDeTotalesPorConcepto,
  ): Promise<{ saldos: SaldosDelRango; efecto: string }> {
    const { consultas, tiposDeCambio, reloj } = this.dependencias;
    const costo = await consultas.saldosDelRango(filtro);
    const extranjeros = await consultas.saldosPorMonedaExtranjera(filtro);
    const hoy = await reloj.hoy(operador);
    const { desde, hasta } = filtro;
    const { revaluacion, efecto } = await revaluarElEfectivo(tiposDeCambio, { saldos: extranjeros, desde, hasta, hoy });
    return {
      efecto,
      saldos: {
        saldoAlInicio: deCentavos(aCentavos(costo.saldoAlInicio) + revaluacion.alInicio),
        saldoAlFinal: deCentavos(aCentavos(costo.saldoAlFinal) + revaluacion.alFinal),
      },
    };
  }
}
