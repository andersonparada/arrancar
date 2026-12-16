import type { DuenoDeDocumento } from '../../dominio/documento-de-respaldo.js';
import type { BajaLeida, FiltroDeBajas } from '../dto/baja.dto.js';
import type { CompraDto, FichaDeCompraDto, FiltroDeCompras, LineaDeCompraDto } from '../dto/compra.dto.js';
import type { DocumentoDeRespaldoDto } from '../dto/documento-de-respaldo.dto.js';
import type { FiltroDeVentas, VentaDto } from '../dto/venta.dto.js';

/** La venta como la lee la base: sin lo de «sin documento», que depende de hoy y los calcula quien la pide. */
export type VentaLeida = Omit<VentaDto, 'sinDocumento' | 'diasSinDocumento' | 'enRojo'>;

/** La ficha de la compra tal como sale de la base: los documentos de respaldo los suma quien la arma. */
export type FichaDeCompraSinDocumentos = Omit<FichaDeCompraDto, 'documentos'>;

/** Lecturas de las compras para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasCompras {
  listar(filtro: FiltroDeCompras): Promise<CompraDto[]>;
  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  ficha(compraId: string): Promise<FichaDeCompraSinDocumentos>;
  lineas(compraId: string): Promise<LineaDeCompraDto[]>;
  /** Los animales dados de alta por la compra que el operador ve. */
  animalesDeLaCompra(compraId: string): Promise<string[]>;
  /** La compra que dio de alta al animal; nula si no entró por una compra o el operador no ve el animal. */
  compraDelAnimal(animalId: string): Promise<string | null>;
}

/** Lecturas de las ventas para pantallas. */
export interface ConsultasVentas {
  listar(filtro: FiltroDeVentas): Promise<VentaLeida[]>;
  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  obtener(ventaId: string): Promise<VentaLeida>;
}

/** Lecturas de las bajas: traen las clases de documento que tienen para calcular el soporte. */
export interface ConsultasBajas {
  listar(filtro: FiltroDeBajas): Promise<BajaLeida[]>;
  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  obtener(bajaId: string): Promise<BajaLeida>;
  deLaVenta(ventaId: string): Promise<BajaLeida[]>;
}

/** Los documentos de respaldo y su dueño. */
export interface DocumentosDeRespaldo {
  /** Si el dueño existe y el operador lo ve. */
  existeElDueno(dueno: DuenoDeDocumento): Promise<boolean>;
  delDueno(dueno: DuenoDeDocumento): Promise<DocumentoDeRespaldoDto[]>;
  /** El documento y su dueño, si el operador lo ve; con `bloqueando`, la fila queda bloqueada hasta el final de la transacción. */
  buscar(
    documentoId: string,
    bloqueando?: boolean,
  ): Promise<{ documento: DocumentoDeRespaldoDto; dueno: DuenoDeDocumento } | null>;
  agregar(
    dueno: DuenoDeDocumento,
    datos: Omit<DocumentoDeRespaldoDto, 'id' | 'archivoId'>,
  ): Promise<DocumentoDeRespaldoDto>;
  /** Deja el archivo nuevo en el documento (el anterior ya no se usa). */
  ponerArchivo(documentoId: string, archivoId: string): Promise<void>;
  quitar(documentoId: string): Promise<void>;
}
