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
  respaldaRecibos: boolean;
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
  /** El módulo que la ordenó: solo él la deshace. */
  moduloDeOrigen?: string | null;
  renglones: RenglonDeLiga[];
}

/** Lo que identifica un envío para que repetirlo no haga nada dos veces. */
export interface EnvioRepetible {
  claveDeIdempotencia: string;
  hashDelContenido: string;
}

/** Lo que dejó el envío de una liga, además de la liga. */
export interface EnvioDeLiga extends EnvioRepetible {
  enBodega: bigint;
  yaSalido: bigint;
}

export interface EntradaDelMovimiento {
  entradaId: string;
  fecha: string;
}

export interface LigasPorFacturar {
  documento(documentoDeCompraId: string): Promise<DocumentoPorLigar | null>;
  /** Si la factura de un recibo sacó su IVA del costo de lo que esta liga ya había ligado. */
  rebajadaPorSuFactura(liga: LigaGuardada): Promise<boolean>;
  /** De cada movimiento de una entrada por facturar vigente, su entrada; los demás no salen. */
  entradasDe(movimientoIds: readonly string[]): Promise<Map<string, EntradaDelMovimiento>>;
  creadorDe(entradaId: string): Promise<string | null>;
  /** Por línea, las diezmilésimas que ya tienen entrada: lo recibido y lo ligado. */
  cantidadAplicada(lineaIds: readonly string[]): Promise<Map<string, bigint>>;
  /** Lo que esos movimientos ya tienen ligado a la línea: cantidad en la unidad base y centavos facturados. */
  ligadoDe(lineaId: string, movimientoIds: readonly string[]): Promise<{ cantidad: bigint; centavos: bigint }>;
  agregar(liga: LigaGuardada, envio: EnvioDeLiga): Promise<void>;
  /** Toma el candado de la clave y devuelve lo que este usuario ya guardó con ella. */
  reservarClave(clave: string): Promise<(EnvioDeLiga & { ligaId: string }) | null>;
  /** Con candado, salvo que se pida solo para saber qué documentos hay que tomar antes. */
  buscar(ligaId: string, sinCandado?: boolean): Promise<LigaGuardada | null>;
  /** El módulo que ordenó cada entrada; las anotadas a mano no vienen. */
  ordenantesDe(entradaIds: readonly string[]): Promise<Map<string, string>>;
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
  /** Solo al guardarla. */
  claveDeIdempotencia?: string;
  hashDelContenido?: string;
}

export interface BajasPorFacturar {
  /** Toma el candado de la clave y devuelve la huella con la que este usuario ya la usó. */
  reservarClave(clave: string): Promise<string | null>;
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
