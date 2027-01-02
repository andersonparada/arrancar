import type { EntradaDeValores } from '../../dominio/entradas/entrada-de-valores.js';

export interface RepositorioDeEntradasDeValores {
  agregar(entrada: EntradaDeValores): Promise<void>;
  /** La vigente de esa devolución, con la fila bloqueada. */
  bloquearVigenteDeCompra(pagoDeCompraId: string): Promise<EntradaDeValores | null>;
  marcarAnulada(id: string, anulacion: { fecha: string; motivo: string; anuladoPor: string }): Promise<void>;
}
