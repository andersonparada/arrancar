import type { PartidaEnMonedaExtranjera } from '../../../core/contratos/multimoneda.contratos.js';
import type { TipoDeCambio } from '../../../core/compartido/dominio/tipo-de-cambio.js';

/** Cómo se calcula el diferencial (`multimoneda.diferencial.metodo`): acumulativo (B) o con reversión (C). */
export type NombreDelMetodo = 'acumulativo' | 'reversion';

/** Los tipos de una moneda que el cálculo del mes necesita. */
export interface TiposDeLaMoneda {
  /** El del último día del mes anterior; solo hace falta si hay partidas que ya existían (saldo inicial distinto de cero). */
  inicio: TipoDeCambio | null;
  /** El del último día del mes. */
  cierre: TipoDeCambio;
}

export interface EntradaDeCalculo {
  partida: PartidaEnMonedaExtranjera;
  tipos: TiposDeLaMoneda;
  /** Primer día del mes (`AAAA-MM-DD`). */
  desde: string;
}

/** El resultado de una partida en quetzales; positivo es ganancia y negativo, pérdida. */
export interface ResultadoDeCalculo {
  /** Con lo que empezó el mes (B: valor en libros; C: valor original de lo que había). */
  baseEnQuetzalesCentavos: number;
  realizadoCentavos: number;
  noRealizadoCentavos: number;
  /** Solo con C: lo no realizado del cierre anterior que se reversa el día 1; con B es cero. Va con el signo del efecto. */
  reversionCentavos: number;
}

/** Strategy (refactoring.guru): cada método de §8.3 calcula una partida; la fórmula vive solo en estas clases. */
export interface MetodoDeDiferencial {
  calcular(entrada: EntradaDeCalculo): ResultadoDeCalculo;
}
