import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { ClaseDeDocumento, DocumentoPorCobrar } from '../../dominio/documento-por-cobrar.js';
import type { ContrasenaDelCliente } from '../../dominio/contrasena-del-cliente.js';

/** Lo que llega de Libro de ventas; el resto (id, estado, origen) lo pone el repositorio. */
export interface DocumentoNuevo {
  /** El documento de Libro de ventas; nulo en lo que nace de un cheque rechazado. */
  documentoId: string | null;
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
  /** El vencimiento es el de los comprobantes que sustituye y puede ser anterior a la emisión (§6.4). */
  heredaVencimiento?: boolean;
  /** `sin_auxiliar`: viene de «Clientes sin auxiliar» con el id que ya conoce Libro de ventas. */
  origen?: 'libro_de_ventas' | 'sin_auxiliar' | 'cheque_rechazado' | 'devolucion_de_venta';
  devolucionDeSaldoId?: string;
  /** Solo la rebaja interna de una venta que se devolvió. */
  devolucionDeVentaId?: string;
  /**
   * Desde qué día cuenta si no es el de su emisión: el del ingreso (origen `sin_auxiliar`) o, en la factura que volvió a
   * cubrir comprobantes, el fin del tramo de la anterior.
   */
  ingresadoEl?: string;
  id?: string;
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
  /**
   * Por el id del documento de Libro de ventas (el cargo vigente primero, si hay varios); con `bloquear`, deja la fila
   * para este caso de uso.
   */
  buscarPorDocumentoDeLibro(documentoId: string, bloquear: boolean): Promise<DocumentoPorCobrar | null>;
  /** Todos los de ese documento de Libro de ventas, bloqueados, del más antiguo al más nuevo. */
  buscarTodosPorDocumentoDeLibro(documentoId: string): Promise<DocumentoPorCobrar[]>;
  buscarPorId(id: string, bloquear: boolean): Promise<DocumentoPorCobrar | null>;
  /** Los que existen de esos ids, bloqueados y ordenados por id. */
  buscarVarios(ids: readonly string[]): Promise<DocumentoPorCobrar[]>;
  /** El saldo inicial vigente de esa factura del cliente (los tipos de factura cuentan como uno); `null` si no está. */
  buscarSaldoInicialDeLaFactura(factura: FacturaAnterior): Promise<DocumentoPorCobrar | null>;
  /** El documento del Libro cambió de serie y número (lo sustituyó otra factura): su cargo lo sigue. */
  renumerarDelLibro(documentoId: string, numeracion: { serie: string; numero: string }): Promise<void>;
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
  /** Con qué se movió un cargo, para decir qué anular primero: recibos, notas, castigos y diferencias menores. */
  movimientosDelCargo(cargoId: string): Promise<string[]>;
}

/** Un ajuste de diferencia menor como estaba antes de pasar a la factura (§24.8-G); el dinero como texto. */
export interface AjustePorTrasladar {
  id: string;
  documentoId: string;
  monto: string;
  fecha: string;
  causa: string;
  motivo: string;
  cobroId: string | null;
  estado: string;
}

/** Lo que mueve la deuda de unos comprobantes de control a la factura que los regulariza (§6.4). */
export interface TrasladosDeDeuda {
  /** Si alguno de los cargos tiene un castigo vigente. */
  tienenCastigos(cargoIds: readonly string[]): Promise<boolean>;
  /** Los ajustes de saldo vigentes de esos cargos, bloqueados. */
  ajustesVigentes(cargoIds: readonly string[]): Promise<AjustePorTrasladar[]>;
  /** Las aplicaciones y los ajustes vigentes pasan al destino con su fecha y los cargos quedan `sustituido`. */
  trasladar(traslado: { cargoIds: readonly string[]; destinoId: string; sustituidoEl: string }): Promise<void>;
  /** El día en que terminó el último tramo en que alguno de esos cargos estuvo sustituido; nulo si nunca lo estuvo. */
  finDelUltimoTramo(cargoIds: readonly string[]): Promise<string | null>;
  /** Si el documento reemplazó a otros cargos. */
  sustituyeCargos(documentoId: string): Promise<boolean>;
  /** Bloquea, en orden de id, los cobros aplicados a esos cargos: van antes que los cargos. */
  bloquearCobros(cargoIds: readonly string[]): Promise<void>;
  /** Los comprobantes que la factura sustituye, bloqueados. */
  sustituidosPor(facturaId: string): Promise<string[]>;
  /** Los ajustes que la factura heredó de ellos y siguen vigentes. */
  ajustesHeredados(facturaId: string): Promise<AjustePorTrasladar[]>;
  /**
   * Devuelve a los comprobantes lo que pasó a la factura y sigue allí (lo anulado después no revive), los deja vigentes
   * y anota el tramo, hasta `hasta`, en que estuvieron sustituidos.
   */
  deshacer(traslado: { facturaId: string; hasta: string }): Promise<void>;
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
