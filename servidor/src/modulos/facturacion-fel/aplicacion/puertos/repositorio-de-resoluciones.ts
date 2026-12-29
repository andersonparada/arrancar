import type { ResolucionFiscal } from '../../dominio/resolucion-fiscal.js';

export type ResolucionRegistrada = ResolucionFiscal & { id: string };

export interface RepositorioDeResoluciones {
  /** De la más reciente a la más antigua. */
  listar(): Promise<ResolucionRegistrada[]>;
  buscar(id: string): Promise<ResolucionRegistrada | null>;
  agregar(resolucion: ResolucionFiscal): Promise<ResolucionRegistrada>;
  cerrar(id: string, vigenteHasta: string): Promise<void>;
}
