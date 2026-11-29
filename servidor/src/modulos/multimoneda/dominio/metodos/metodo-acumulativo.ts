import { efectoDe } from '../efecto.js';
import { proporcional } from '../proporcion.js';
import {
  exigirLiquidable,
  exigirSaldoFinal,
  liquidacionesEnOrden,
  nacioEnElMes,
  realizadoPuntual,
  saldoDeArranque,
  tipoDeInicio,
} from './hechos-de-partida.js';
import type { EntradaDeCalculo, MetodoDeDiferencial, ResultadoDeCalculo } from './metodo-de-diferencial.js';

/**
 * Método B, acumulativo (§8.3): cada mes se parte del valor al tipo de cierre del mes anterior (o del valor original si la
 * partida nació en el mes) y la base del mes siguiente es el tipo de cierre de este. Lo realizado se mide contra lo que
 * quedaba en libros de la partida, repartido en proporción a lo liquidado (la última liquidación se lleva el resto, así
 * no queda residuo de redondeo en una partida saldada).
 */
export class MetodoAcumulativo implements MetodoDeDiferencial {
  calcular(entrada: EntradaDeCalculo): ResultadoDeCalculo {
    const { forma } = entrada.partida;
    if (forma === 'realizado') return realizadoPuntual(entrada.partida);
    return forma === 'fondo' ? this.fondo(entrada) : this.partida(entrada);
  }

  /** Cuenta bancaria: lo no realizado es lo que vale el saldo al cierre menos lo que va en libros con los movimientos. */
  private fondo(entrada: EntradaDeCalculo): ResultadoDeCalculo {
    const { partida, tipos } = entrada;
    const base =
      partida.saldoAlInicioCentavos === 0 ? 0 : tipoDeInicio(entrada).aQuetzales(partida.saldoAlInicioCentavos);
    const enLibros = base + (partida.movimientosEnQuetzalesCentavos ?? 0);
    const valorAlCierre = tipos.cierre.aQuetzales(partida.saldoAlFinalCentavos);
    return {
      baseEnQuetzalesCentavos: base,
      realizadoCentavos: 0,
      reversionCentavos: 0,
      noRealizadoCentavos: efectoDe(partida.sentido, enLibros, valorAlCierre),
    };
  }

  /** Documento con liquidaciones: realizado por cada liquidación y no realizado de lo que queda. */
  private partida(entrada: EntradaDeCalculo): ResultadoDeCalculo {
    const { partida, tipos } = entrada;
    let saldo = saldoDeArranque(entrada);
    const base = nacioEnElMes(entrada)
      ? partida.valorOriginalEnQuetzalesCentavos
      : tipoDeInicio(entrada).aQuetzales(saldo);
    let enLibros = base;
    let realizado = 0;
    for (const liquidacion of liquidacionesEnOrden(partida)) {
      exigirLiquidable(partida, saldo, liquidacion.montoCentavos);
      const baseDeLaLiquidacion = baseDeLiquidar(entrada, { enLibros, saldo }, liquidacion.montoCentavos);
      realizado += efectoDe(partida.sentido, baseDeLaLiquidacion, liquidacion.enQuetzalesCentavos);
      enLibros -= baseDeLaLiquidacion;
      saldo -= liquidacion.montoCentavos;
    }
    exigirSaldoFinal(partida, saldo);
    const valorAlCierre = tipos.cierre.aQuetzales(saldo);
    return {
      baseEnQuetzalesCentavos: base,
      realizadoCentavos: realizado,
      reversionCentavos: 0,
      noRealizadoCentavos: efectoDe(partida.sentido, enLibros, valorAlCierre),
    };
  }
}

/**
 * Lo que va en libros de la parte que se liquida. Una anulación (monto negativo) sobre una partida saldada la reabre y
 * se valúa al tipo de inicio del mes (como quedó en libros al cierre anterior) o, si la partida nació en el mes, a su valor original.
 */
function baseDeLiquidar(
  entrada: EntradaDeCalculo,
  { enLibros, saldo }: { enLibros: number; saldo: number },
  monto: number,
): number {
  if (saldo !== 0) return proporcional(enLibros, monto, saldo);
  if (monto >= 0) return 0;
  if (nacioEnElMes(entrada))
    return proporcional(entrada.partida.valorOriginalEnQuetzalesCentavos, monto, entrada.partida.montoOriginalCentavos);
  return tipoDeInicio(entrada).aQuetzales(monto);
}
