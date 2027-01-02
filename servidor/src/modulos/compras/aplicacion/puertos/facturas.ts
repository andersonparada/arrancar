import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { LigaOrdenada } from '../../../core/contratos/inventarios-por-facturar.contratos.js';
import type { ClaseDeDiferencia, Facturado } from '../../dominio/cotejo.js';
import type { FacturaLigadaDto } from '../dto/factura.dto.js';

export interface LineaDeDocumento {
  lineaId: string;
  numero: number;
  descripcion: string;
  /** Centavos de quetzal. */
  total: bigint;
  costo: bigint;
  /** Centavos de la moneda del documento; nulo en quetzales. */
  totalEnMoneda: bigint | null;
}

/** El documento del Libro de compras que se liga. */
export interface DocumentoDeCompra {
  id: string;
  tipo: string;
  numero: string;
  fecha: string;
  vigente: boolean;
  proveedorId: string;
  moneda: string;
  documentoAfectadoId: string | null;
  /** La factura de un recibo: allá está el recibo, que es lo que se liga. */
  respaldaRecibos: boolean;
  lineas: LineaDeDocumento[];
}

export interface FilaDeLiga {
  ligaId: string;
  ordenId: string;
  lineaDeOrdenId: string;
  documentoDeCompraId: string;
  lineaDeDocumentoId: string;
  cantidad: string;
  total: bigint;
  costo: bigint;
  totalEnMoneda: bigint | null;
  signo: 1 | -1;
  repone: boolean | null;
  vigente: boolean;
  facturaDeEntradaId: string | null;
  ligasDeBodegaPosteriores: string[];
}

export interface EnvioDeLigaDeFactura {
  claveDeIdempotencia: string;
  hashDelContenido: string;
}

/** El envío y lo que se le avisó a quien ligó. */
export interface EnvioConAvisos extends EnvioDeLigaDeFactura {
  avisos: string[];
}

export interface RecibidoDirecto {
  lineaDeDocumentoId: string;
  lineaDeOrdenId: string;
  /** En la unidad de la orden; nulo si no se puede saber. */
  cantidad: string | null;
}

export interface Ligado {
  total: bigint;
  costo: bigint;
  totalEnMoneda: bigint;
}

/** Lo que se sabe de una línea de orden para cotejarla, vea o no el usuario la orden. */
export interface CifrasDeLinea {
  ordenId: string;
  lineaId: string;
  moneda: string;
  tipoOficial: string;
  pedida: bigint;
  pactado: bigint | null;
  recibida: bigint;
  facturado: Facturado;
  otraMoneda: boolean;
  porRepartir: boolean;
  documentos: string[];
}

export interface Excepcion {
  ordenId: string;
  documentoDeCompraId: string;
  clase: ClaseDeDiferencia;
  monto: bigint;
}

/** Un movimiento de la entrada a bodega que dejó un recibo de la línea. */
export interface EntradaDeRecibo {
  lineaDeOrdenId: string;
  movimientoId: string;
}

export interface RepositorioDeFacturas {
  /** Toma el candado de la clave y devuelve lo que ya se ligó con ella. */
  porClave(clave: string): Promise<(EnvioConAvisos & { ligaId: string }) | null>;
  documento(documentoId: string): Promise<DocumentoDeCompra | null>;
  /** `for update`, primero las notas y después las facturas, por id: el primer candado de todo lo que cambia un cotejo. */
  bloquearDocumentos(documentoIds: readonly string[]): Promise<void>;
  /** Lo ligado de cada línea del Libro en todas las órdenes; se llama con el documento tomado. */
  ligado(lineaDeDocumentoIds: readonly string[]): Promise<Map<string, Ligado>>;
  agregar(filas: readonly FilaDeLiga[], envio: EnvioConAvisos): Promise<void>;
  deLaLiga(ligaId: string): Promise<FilaDeLiga[]>;
  /** Cuántas partes vigentes tiene la liga en toda la empresa, las vea o no el usuario. */
  partesVigentesDeLaLiga(ligaId: string): Promise<number>;
  soltarLiga(ligaId: string, soltada: { usuarioId: string; en: Date; motivo: string }): Promise<void>;
  /** Las líneas de orden que esa factura tiene ligadas. */
  lineasDeLaFactura(documentoId: string): Promise<Set<string>>;
  /** Las notas de crédito o débito que sobre esa factura están ligadas a esas líneas. */
  hayNotasLigadas(documentoId: string, lineaDeOrdenIds: readonly string[]): Promise<boolean>;
  documentosDeLaOrden(ordenId: string): Promise<string[]>;
  facturasDeLaOrden(ordenId: string): Promise<FacturaLigadaDto[]>;
  /** Una página de los documentos vigentes del proveedor, los más nuevos primero; vacía al terminar. */
  delProveedor(proveedorId: string, saltar: number): Promise<DocumentoDeCompra[]>;
  /** Lo recibido directo en «Por recibir» de esas líneas del Libro, que la orden todavía no cuenta como recibido. */
  directoPorLigar(ordenId: string, lineaDeDocumentoIds: readonly string[]): Promise<RecibidoDirecto[]>;
  entradasDeRecibos(lineaDeOrdenIds: readonly string[]): Promise<EntradaDeRecibo[]>;
  /** Las ligas de la orden que cobran algo que entró a bodega y todavía no está ligado allá. */
  ligasPorLigarEnBodega(ordenId: string): Promise<Set<string>>;
  /** Apunta en esas partes la liga de bodega recién hecha; repetirlo no la duplica. */
  anotarLigaDeBodega(partes: readonly FilaDeLiga[], ligaDeBodegaId: string): Promise<void>;
  cifras(documentoIds: readonly string[]): Promise<CifrasDeLinea[]>;
  excepciones(ordenIds: readonly string[]): Promise<Excepcion[]>;
  aceptar(excepcion: Excepcion & { motivo: string; aceptadaPor: string; propia: boolean }): Promise<void>;
  apagarExcepciones(documentoId: string): Promise<void>;
  /** Si el usuario creó, corrigió o envió la orden. */
  esPropia(ordenId: string, usuarioId: string): Promise<boolean>;
  /** Al anularse el documento: suelta todas sus ligas y dice cuántas. */
  soltarDelDocumento(documentoId: string, motivo: string): Promise<number>;
  ligasDelDocumento(documentoId: string): Promise<number>;
}

/** La liga de la factura con lo que ya entró a bodega la hace quien lleva las existencias. */
export interface BodegaDeFacturas {
  ligar(operador: Operador, liga: Omit<LigaOrdenada, 'origen'>): Promise<{ ligaId: string | null; avisos: string[] }>;
  desligar(operador: Operador, pedido: { ligaId: string; motivo: string }): Promise<void>;
}

export interface VecinosDeLaFactura {
  /** @throws el error de quien ya autorizó o pagó el documento. */
  exigirLibre(operador: Operador, documentoId: string): Promise<void>;
}

export interface PoliticaDeCotejo {
  /** En centésimas de punto y en centavos de quetzal. */
  tolerancias(
    operador: Operador,
  ): Promise<{ porcentajeDePrecio: bigint; porLinea: bigint; porOrden: bigint; porcentajeDeCantidad: bigint }>;
}
