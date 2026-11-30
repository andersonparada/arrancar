import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Activo } from '../../dominio/activo.js';
import type { ActivoDividido } from '../../dominio/eventos.js';

/** Qué parte de qué activo se separa, desde cuándo y por qué operación (el traslado, la baja o el inventario que la provoca). */
export interface PedidoDeParteSeparada {
  /** El activo de origen, ya bloqueado, con los candados del cierre puestos por quien llama. */
  origen: Activo;
  cantidad: number;
  fecha: string;
  /** Lo que dice la división, p. ej. «Traslado parcial, boleta 2027-0012». */
  motivo: string;
  causa: 'traslado' | 'baja' | 'inventario';
}

/** El activo nuevo con las unidades separadas y el evento de la división, que quien llama publica al confirmar. */
export interface ParteSeparada {
  nuevo: Activo;
  evento: ActivoDividido;
}

/**
 * La división automática (§6.11): un traslado o una baja de una parte de un grupo separa antes esa parte en un activo
 * nuevo, dentro de la misma transacción, y opera sobre él.
 */
export interface SeparadorDePartes {
  /**
   * @throws DivisionNoPermitida, CantidadASepararInvalida, DivisionInvalida, MesCerrado o DivisionConMovimientosPosteriores
   *   si el activo no admite la división.
   */
  separar(operador: Operador, pedido: PedidoDeParteSeparada): Promise<ParteSeparada>;
}
