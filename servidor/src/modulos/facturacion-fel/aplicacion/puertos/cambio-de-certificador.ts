import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { FormaQueCertifica } from '../../../core/contratos/facturacion-fel-cambio.contratos.js';

/** Las formas de venta, que son de quien vende. */
export interface FormasDeLasConexiones {
  /** Vacía si nadie vende con certificador. */
  de(operador: Operador, conexionId: string): Promise<FormaQueCertifica[]>;
  reemplazada(operador: Operador, cambio: { anteriorId: string; nuevaId: string }): Promise<void>;
  pedidosSinEntregar(operador: Operador, conexionId: string): Promise<number>;
  abandonada(operador: Operador, cambio: { conexionId: string }): Promise<void>;
}

/** Lo pedido por una conexión que todavía no llegó al certificador, y lo que sigue sin terminar. */
export interface SolicitudesDeUnaConexion {
  /** Las facturas pendientes de emitir (no las notas ni las anulaciones) de esos tipos. */
  porPasar(conexionId: string, tiposDte: readonly string[]): Promise<number>;
  pasar(cambio: { anteriorId: string; nuevaId: string; tiposDte: readonly string[] }): Promise<number>;
  contarSinResolver(conexionId: string): Promise<number>;
  /** Facturas de venta que el certificador o la SAT rechazaron y nadie corrigió, sustituyó ni anuló. */
  contarRechazadasSinResolver(conexionId: string): Promise<number>;
  /** Notas que la SAT rechazó y nadie ha decidido; solo se avisan. Una cadena con varios rechazos cuenta una vez. */
  contarNotasSinDecidir(conexionId: string): Promise<number>;
}
