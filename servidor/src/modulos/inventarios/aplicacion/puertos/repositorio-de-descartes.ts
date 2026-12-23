import type { CausaDeDescarteDeCompra } from '../../../core/contratos/libro-de-compras-inventario.contratos.js';

/** Una línea del libro apartada de la bandeja. */
export interface DescarteDeLinea {
  id: string;
  lineaId: string;
  documentoId: string;
  motivo: string;
  /** Si descartar quitó la marca de inventario en el libro. */
  quitoLaMarca: boolean;
  /** Nula si nadie dijo que ya estuviera en los saldos iniciales ni que fuera un gasto. */
  causa: CausaDeDescarteDeCompra | null;
}

export interface NuevoDescarte {
  empresaId: string;
  lineaId: string;
  documentoId: string;
  motivo: string;
  quitoLaMarca: boolean;
  causa: CausaDeDescarteDeCompra | null;
  /** El día real del descarte. */
  fecha: string;
  estabaEnElPuente: boolean;
}

export interface DevolucionDeDescarte {
  usuarioId: string;
  ahora: Date;
  /** El día de la devolución a la bandeja. */
  fecha: string;
}

/** Las líneas descartadas de la bandeja «Por recibir» (§5.16). La seguridad por empresa (RLS) limita todo. */
export interface RepositorioDeDescartes {
  vigente(lineaId: string): Promise<DescarteDeLinea | null>;
  agregar(descarte: NuevoDescarte): Promise<void>;
  /** El descarte deja de ser vigente y queda como historia, con quien lo devolvió. */
  devolver(descarteId: string, devolucion: DevolucionDeDescarte): Promise<void>;
}
