import type { FiltroDeLineasDelLibro, LineaDelLibroParaLigarDto, LineaDelLibroSolicitada } from '../dto/compra.dto.js';

/** Las líneas del Libro de compras que alimentan una compra de ganado. */
export interface LineasDeCompras {
  /** Cuántas de esas líneas existen en el libro de la empresa. */
  cuantasExisten(lineas: LineaDelLibroSolicitada[]): Promise<number>;
  /** Cuántas de esas líneas pertenecen a un documento del libro ya anulado. */
  cuantasDeDocumentosAnulados(lineas: LineaDelLibroSolicitada[]): Promise<number>;
  /** Cuáles de esas líneas ya alimentan una compra (las ids de las líneas del libro). */
  yaLigadas(lineas: LineaDelLibroSolicitada[]): Promise<string[]>;
  agregar(compraId: string, lineas: LineaDelLibroSolicitada[]): Promise<void>;
  /** Quita una línea de la compra; devuelve si existía. */
  quitar(compraId: string, lineaId: string): Promise<boolean>;
  /** Quita todas las de la compra (al anularla). */
  quitarTodas(compraId: string): Promise<void>;
  /** Las líneas vigentes del libro que ninguna compra tiene ligadas, las más recientes primero (hasta 100). */
  disponibles(filtro: FiltroDeLineasDelLibro): Promise<LineaDelLibroParaLigarDto[]>;
}

/** La compra vigente ligada a un documento del libro de compras, vista desde Ganadería. */
export interface CompraLigadaAlDocumento {
  compraId: string;
  numero: number;
  anioDeNumero: number;
}

/** Pregunta, sin depender de la RLS de quien anula el documento, qué compra vigente lo tiene ligado. */
export interface ComprasLigadasAlLibro {
  delDocumento(documentoId: string): Promise<CompraLigadaAlDocumento | null>;
}

/** Marca las ventas ligadas a un documento anulado, por la función `security definer`. */
export interface MarcadorDeDocumentosAnulados {
  marcar(modulo: string, documentoId: string): Promise<string[]>;
}
