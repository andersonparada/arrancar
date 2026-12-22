import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { LineaParaMarcar } from '../../dominio/marca-de-inventario.js';

/** Lee y cambia la marca de inventario de las líneas; RLS limita todo a la empresa de la transacción. */
export interface MarcasDeInventario {
  /** La línea del documento, con el documento bloqueado para compartir (anular lo espera). Nula si no existe. */
  buscar(lineaId: string, documentoId: string): Promise<LineaParaMarcar | null>;
  cambiar(lineaId: string, marca: { esInventario: boolean; enPuenteDeInventario: boolean }): Promise<void>;
}

/** Avisa a los demás módulos antes de poner la marca de inventario a una línea (lo que se marque no puede estar ya costeado). */
export interface AvisosDeMarca {
  /** Aviso `linea_por_marcar_como_inventario`: quien ya costeó la línea lanza su error y se deshace todo. */
  avisarPorMarcar(operador: Operador, aviso: { lineaId: string; documentoId: string }): Promise<void>;
}
