import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { DocumentoPorCobrar } from '../../dominio/documento-por-cobrar.js';

/** Lo que un abono rebaja de un cargo del mismo cliente, antes de guardarse. */
export interface NuevaAplicacionDeAbono {
  abonoId: string;
  cargoId: string;
  clienteId: string;
  montoCentavos: number;
  /** Desde cuándo rebaja (`AAAA-MM-DD`). */
  fecha: string;
}

export interface AplicacionDeAbono extends NuevaAplicacionDeAbono {
  id: string;
  vigente: boolean;
}

/** Una aplicación con el nombre de sus dos documentos, para mostrarla. */
export interface AplicacionConDocumentos {
  aplicacion: AplicacionDeAbono;
  abono: Pick<DocumentoPorCobrar, 'id' | 'tipo' | 'serie' | 'numero'>;
  cargo: Pick<DocumentoPorCobrar, 'id' | 'tipo' | 'serie' | 'numero'>;
  /** Es la de la nota a la factura que corrige: no se quita. */
  automatica: boolean;
}

export interface RepositorioDeAplicaciones {
  agregar(nuevas: readonly NuevaAplicacionDeAbono[]): Promise<void>;
  /** Los cargos a los que el abono ya tiene una aplicación vigente (la base no admite dos por par). */
  cargosConAplicacionVigente(abonoId: string): Promise<string[]>;
  /** Con `bloquear` deja la fila para este caso de uso. */
  buscar(id: string, bloquear: boolean): Promise<AplicacionDeAbono | null>;
  /** Pasa la aplicación a no vigente: el cargo vuelve a deber y el abono recupera su saldo libre. */
  desactivar(id: string): Promise<void>;
}

export interface ConsultasDeAplicaciones {
  /** Las aplicaciones vigentes de un documento: las que hizo (si es un abono) o las que recibió (si es un cargo). */
  vigentesDe(documento: Pick<DocumentoPorCobrar, 'id' | 'clase'>): Promise<AplicacionConDocumentos[]>;
}

/** Avisa a Libro de ventas si un documento ya tiene aplicaciones (`libro-de-ventas.marcar_procesado`). */
export interface LibroDeVentasProcesado {
  marcar(operador: Operador, documentoId: string, procesado: boolean): Promise<void>;
}

/** Un documento de la cartera con lo que le falta cobrar (cargo) o le queda libre (abono) a una fecha. */
export interface DocumentoConSaldo {
  documento: DocumentoPorCobrar;
  saldoCentavos: number;
}

/** Los saldos de todos los documentos de un cliente en esta empresa, a hoy (`corte` nulo) o a una fecha de corte. */
export interface SaldosAlCorte {
  documentosDelCliente(clienteId: string, corte: string | null): Promise<DocumentoConSaldo[]>;
}
