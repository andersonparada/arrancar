import type { AjusteDeSaldo, AjusteNuevo } from '../../dominio/ajuste-de-saldo.js';
import type { AnulacionConMotivo } from './puertos-de-saldo-a-favor.js';

export interface RepositorioDeAjustes {
  /** Guarda una diferencia menor vigente. */
  agregar(nuevo: AjusteNuevo): Promise<AjusteDeSaldo>;
  buscar(id: string): Promise<AjusteDeSaldo | null>;
  /** Con la fila bloqueada para este caso de uso. */
  bloquear(id: string): Promise<AjusteDeSaldo | null>;
  delDocumento(documentoId: string): Promise<AjusteDeSaldo[]>;
  /** Los vigentes que nacieron de ese cobro. */
  vigentesDelCobro(cobroId: string): Promise<AjusteDeSaldo[]>;
  anular(id: string, anulacion: AnulacionConMotivo): Promise<void>;
}

export interface TopeDeAjustes {
  topeDeDiferenciaMenorCentavos(contexto: { empresaId: string; cuentaId: string }): Promise<number>;
}
