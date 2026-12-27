import type { CausaDeResto } from '../../../core/contratos/inventarios-restos.contratos.js';
import type { RestoDelDocumento } from '../../dominio/errores-de-restos.js';
import type { DevolucionDeDescarte } from './repositorio-de-descartes.js';

export interface NuevoResto {
  empresaId: string;
  documentoId: string;
  lineaId: string;
  /** La nota de crédito que cubre el resto; nulos con las demás causas. */
  documentoDeNotaId: string | null;
  lineaDeNotaId: string | null;
  causa: CausaDeResto;
  montoCentavos: bigint;
  motivo: string;
  fecha: string;
}

export interface Resto extends NuevoResto {
  id: string;
  vigente: boolean;
}

/** Los restos descartados de las líneas (INV-5f). La seguridad por empresa (RLS) limita todo. */
export interface RepositorioDeRestos {
  /** El id del resto guardado. */
  agregar(resto: NuevoResto): Promise<string>;
  buscar(restoId: string): Promise<Resto | null>;
  /** El resto deja de ser vigente y queda como historia, con quien lo devolvió. */
  devolver(restoId: string, devolucion: DevolucionDeDescarte): Promise<void>;
  /** Los vigentes del documento, como factura o como la nota que compensa. */
  vigentesDelDocumento(documentoId: string): Promise<RestoDelDocumento[]>;
}
