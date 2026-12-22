import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { ClaseDeDocumento, DocumentoPorCobrar } from '../../dominio/documento-por-cobrar.js';
import type { ContrasenaDelCliente } from '../../dominio/contrasena-del-cliente.js';

/** Lo que llega de Libro de ventas; el resto (id, estado, origen) lo pone el repositorio. */
export interface DocumentoNuevo {
  documentoId: string;
  tipo: string;
  clase: ClaseDeDocumento;
  clienteId: string;
  serie: string | null;
  numero: string;
  documentoAfectadoId: string | null;
  fechaEmision: string;
  /** `null` en un abono, que no vence. */
  vencimiento: string | null;
  totalCentavos: number;
}

/** La factura del sistema anterior que cita una nota. */
export interface FacturaAnterior {
  clienteId: string;
  serie: string | null;
  numero: string;
}

export interface AnulacionDeDocumento {
  anuladoPor: string;
  motivo: string;
}

export interface RepositorioDeDocumentos {
  /** Guarda el documento como `vigente`, con origen `libro_de_ventas`. */
  agregar(nuevo: DocumentoNuevo): Promise<DocumentoPorCobrar>;
  /** Por el id del documento de Libro de ventas; con `bloquear`, deja la fila para este caso de uso. */
  buscarPorDocumentoDeLibro(documentoId: string, bloquear: boolean): Promise<DocumentoPorCobrar | null>;
  buscarPorId(id: string, bloquear: boolean): Promise<DocumentoPorCobrar | null>;
  /** Los que existen de esos ids, bloqueados y ordenados por id. */
  buscarVarios(ids: readonly string[]): Promise<DocumentoPorCobrar[]>;
  /** El saldo inicial vigente de esa factura del cliente (los tipos de factura cuentan como uno); `null` si no está. */
  buscarSaldoInicialDeLaFactura(factura: FacturaAnterior): Promise<DocumentoPorCobrar | null>;
  cambiarVencimiento(id: string, vencimiento: string): Promise<void>;
  guardarContrasena(ids: readonly string[], contrasena: ContrasenaDelCliente): Promise<void>;
  anular(id: string, anulacion: AnulacionDeDocumento): Promise<void>;
}

/** Lo de Libro de ventas que no viaja en la orden y nunca cambia: la serie y el número impresos. */
export interface DatosDelLibro {
  serieYNumero(documentoId: string): Promise<{ serie: string | null; numero: string }>;
}

/** Lo que cuelga de un documento y le impide darse de baja. */
export interface MovimientosDeDocumentos {
  /**
   * En un cargo: cobros, notas o retenciones aplicadas, castigos o ajustes vigentes. En un abono: devoluciones vigentes de su saldo
   * a favor (sus aplicaciones se sueltan aparte).
   */
  tieneMovimientosVigentes(documento: Pick<DocumentoPorCobrar, 'id' | 'clase'>): Promise<boolean>;
  /** Un abono que se anula suelta sus aplicaciones: los cargos vuelven a deber. Devuelve cuántas soltó. */
  soltarAplicacionesDelAbono(abonoId: string): Promise<number>;
}

/** El interruptor de la cartera de la empresa activa (`funciones_de_empresa`). */
export interface FuncionesDeLaCartera {
  carteraEncendida(): Promise<boolean>;
}

/** Cuánto debe el cliente en esta empresa, en centavos (cargos menos abonos y cobros aplicados). */
export interface SaldosDeClientes {
  saldoCentavos(clienteId: string): Promise<number>;
}

export interface PlazoPorOmision {
  meses(contexto: ContextoEmpresa): Promise<number>;
}
