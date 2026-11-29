import type { PartidaEnMonedaExtranjera } from '../../../core/contratos/multimoneda.contratos.js';
import { efectoDe } from '../efecto.js';
import { proporcional } from '../proporcion.js';
import {
  exigirLiquidable,
  exigirMontoOriginal,
  exigirSaldoFinal,
  liquidacionesEnOrden,
  realizadoPuntual,
  saldoDeArranque,
} from './hechos-de-partida.js';
import type { EntradaDeCalculo, MetodoDeDiferencial, ResultadoDeCalculo } from './metodo-de-diferencial.js';

/**
 * Método C, con reversión (§8.3): la base siempre es el valor original. Lo realizado compara la parte del valor original
 * que se liquida con lo que se pagó; lo no realizado es el valor original de lo que queda contra su valor al cierre y se
 * reversa el día 1 del mes siguiente (lo hará Contabilidad con el evento del cierre), por eso no se acumula.
 */
export class MetodoConReversion implements MetodoDeDiferencial {
  calcular(entrada: EntradaDeCalculo): ResultadoDeCalculo {
    const { forma } = entrada.partida;
    if (forma === 'realizado') return realizadoPuntual(entrada.partida);
    return forma === 'fondo' ? this.fondo(entrada) : this.partida(entrada);
  }

  /** Cuenta bancaria: el valor al cierre contra la suma de los equivalentes de todos sus movimientos. */
  private fondo({ partida, tipos }: EntradaDeCalculo): ResultadoDeCalculo {
    const valorAlCierre = tipos.cierre.aQuetzales(partida.saldoAlFinalCentavos);
    return {
      baseEnQuetzalesCentavos: partida.valorOriginalEnQuetzalesCentavos,
      realizadoCentavos: 0,
      noRealizadoCentavos: efectoDe(partida.sentido, partida.valorOriginalEnQuetzalesCentavos, valorAlCierre),
    };
  }

  /** Documento con liquidaciones: cada una libera la parte proporcional del valor original. */
  private partida(entrada: EntradaDeCalculo): ResultadoDeCalculo {
    const { partida, tipos } = entrada;
    exigirMontoOriginal(partida);
    const originalDe = (saldo: number) =>
      proporcional(partida.valorOriginalEnQuetzalesCentavos, saldo, partida.montoOriginalCentavos);
    const saldoInicial = saldoDeArranque(entrada);
    const { realizado, saldo } = liquidar(partida, saldoInicial, originalDe);
    exigirSaldoFinal(partida, saldo);
    return {
      baseEnQuetzalesCentavos: originalDe(saldoInicial),
      realizadoCentavos: realizado,
      noRealizadoCentavos: efectoDe(partida.sentido, originalDe(saldo), tipos.cierre.aQuetzales(saldo)),
    };
  }
}

/** Recorre las liquidaciones del mes: cada una libera el valor original de la parte del saldo que cubre. */
function liquidar(
  partida: PartidaEnMonedaExtranjera,
  saldoInicial: number,
  originalDe: (saldo: number) => number,
): { realizado: number; saldo: number } {
  let saldo = saldoInicial;
  let realizado = 0;
  for (const liquidacion of liquidacionesEnOrden(partida)) {
    exigirLiquidable(partida, saldo, liquidacion.montoCentavos);
    const nuevoSaldo = saldo - liquidacion.montoCentavos;
    const liberado = originalDe(saldo) - originalDe(nuevoSaldo);
    realizado += efectoDe(partida.sentido, liberado, liquidacion.enQuetzalesCentavos);
    saldo = nuevoSaldo;
  }
  return { realizado, saldo };
}
