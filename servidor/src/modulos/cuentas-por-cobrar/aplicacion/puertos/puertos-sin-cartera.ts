import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  ClaseSinCartera,
  PendienteSinCartera,
  SinAclararDeCartera,
} from '../../../core/contratos/libro-de-ventas.contratos.js';

export interface PedidoDeBaja {
  documentoId: string;
  clase: ClaseSinCartera;
  referenciaEnDestinoId: string;
  fecha: string;
}

/** Lo que la cartera le pregunta y le pide a Libro de ventas sobre lo que está fuera de ella (solo por el mediador). */
export interface LibroSinCartera {
  pendientes(operador: Operador): Promise<PendienteSinCartera[]>;
  sinAclarar(operador: Operador): Promise<SinAclararDeCartera>;
  darDeBaja(operador: Operador, pedido: PedidoDeBaja): Promise<PendienteSinCartera>;
}
