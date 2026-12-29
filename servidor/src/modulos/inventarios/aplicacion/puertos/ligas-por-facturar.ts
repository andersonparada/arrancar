import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ClaseDeBaja } from '../../dominio/baja-por-facturar.js';
import type { TramoLigado } from '../../dominio/liga-de-factura.js';

/** El documento del Libro de compras al que se quiere ligar. */
export interface DocumentoPorLigar {
  id: string;
  /** Familia del documento (`factura`, `recibo`, `factura_especial`…): es del libro, aquí solo se compara. */
  tipo: string;
  vigente: boolean;
  proveedorId: string;
  moneda: string;
  /** El día en que se registra en el libro: de él corre el plazo del crédito. */
  fechaContable: string;
  etiqueta: string;
  /** El recibo que respalda, si es la factura de un recibo. */
  reciboQueRespalda: string | null;
}

export interface RenglonDeLiga extends TramoLigado {
  documentoDeAjusteId: string | null;
}

export interface LigaGuardada {
  id: string;
  documentoDeCompraId: string;
  fecha: string;
  estado: 'vigente' | 'anulado';
  motivoDeLaDiferencia: string | null;
  renglones: RenglonDeLiga[];
}

export interface EntradaDelMovimiento {
  entradaId: string;
  fecha: string;
}

export interface LigasPorFacturar {
  documento(documentoDeCompraId: string): Promise<DocumentoPorLigar | null>;
  /** Si al recibo ya se le anotó su factura. */
  tieneFactura(reciboId: string): Promise<boolean>;
  /** De cada movimiento de una entrada por facturar vigente, su entrada; los demás no salen. */
  entradasDe(movimientoIds: readonly string[]): Promise<Map<string, EntradaDelMovimiento>>;
  creadorDe(entradaId: string): Promise<string | null>;
  /** Por línea, las diezmilésimas que ya tienen entrada: lo recibido y lo ligado. */
  cantidadAplicada(lineaIds: readonly string[]): Promise<Map<string, bigint>>;
  agregar(liga: LigaGuardada): Promise<void>;
  buscar(ligaId: string): Promise<LigaGuardada | null>;
  deshacer(ligaId: string, anulacion: { motivo: string; usuarioId: string; ahora: Date }): Promise<void>;
  tieneLigas(entradaId: string): Promise<boolean>;
  /** Si el documento del kardex es el costo adicional o la rebaja de una liga. */
  esDocumentoDeAjuste(documentoId: string): Promise<boolean>;
  /** Si una nota de crédito de esa factura devolvió o rebajó algo de esos movimientos. */
  hayNotasSobre(movimientoIds: readonly string[], facturaId: string): Promise<boolean>;
}

export interface BajaGuardada {
  id: string;
  movimientoId: string;
  cantidad: bigint;
  monto: bigint;
  claseDeBaja: ClaseDeBaja;
  motivo: string;
  soporte: string;
  fecha: string;
  documentoDeAjusteId: string | null;
  vigente: boolean;
}

export interface BajasPorFacturar {
  agregar(baja: BajaGuardada): Promise<void>;
  buscar(bajaId: string): Promise<BajaGuardada | null>;
  deshacer(bajaId: string, anulacion: { motivo: string; usuarioId: string; ahora: Date }): Promise<void>;
  tieneBajas(entradaId: string): Promise<boolean>;
  /** Si el proveedor tiene en el libro mercadería facturada sin recibir ni ligar. */
  hayFacturaPendiente(proveedorId: string): Promise<boolean>;
}

/** Los vecinos a quienes les importa que una liga se deshaga: Cuentas por pagar no deja si ya autorizó o pagó. */
export interface VecinosDeLaLiga {
  /** @throws el error de quien lo impida. */
  exigirLibre(operador: Operador, documentoDeCompraId: string): Promise<void>;
}

export interface PoliticaDeLigas {
  /** Si quien anotó la entrada no puede ligarle la factura. */
  exigeOtraPersona(operador: Operador): Promise<boolean>;
}

export interface EntradasSinFactura {
  /** Los números de las entradas pendientes del mismo proveedor y artículo que lo que se va a recibir de esas líneas. */
  delMismoArticulo(lineaIds: readonly string[], articuloIds: readonly string[]): Promise<string[]>;
}
