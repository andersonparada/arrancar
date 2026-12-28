import type { BajaDelMovimiento } from '../dto/movimiento-de-lote.dto.js';
import type { MovimientoDeLote } from '../../dominio/movimiento-de-lote.js';

/** Un movimiento de una captura ya guardada, con quién la registró (para reconocer el reintento de la misma persona). */
export interface MovimientoGuardado {
  movimiento: MovimientoDeLote;
  registradoPor: string | null;
}

/** El libro de cabezas de los lotes. La seguridad por empresa y por la finca del lote (RLS) limita lo que se ve. */
export interface RepositorioMovimientosDeLote {
  /** Bloquea las filas de los lotes (en orden de id, para no trabarse) hasta que termine la transacción. */
  bloquear(loteIds: string[]): Promise<void>;
  /** Todos los del lote, vigentes y anulados, en el orden en que pasaron. */
  delLote(loteId: string): Promise<MovimientoDeLote[]>;
  buscar(movimientoId: string): Promise<MovimientoDeLote | null>;
  porClave(claveDeCaptura: string): Promise<MovimientoGuardado[]>;
  /** Los vigentes de un parto: el nacimiento de la camada y los pasos de su destete. */
  delParto(partoId: string): Promise<MovimientoDeLote[]>;
  /** La madre de cada parto que aparece en el libro del lote; faltan las de cerdas de una finca que no se ve. */
  madresDelLibro(loteId: string): Promise<Map<string, string>>;
  /** La salida y la entrada de un paso de cabezas. */
  delPar(parId: string): Promise<MovimientoDeLote[]>;
  deLaBaja(bajaId: string): Promise<MovimientoDeLote | null>;
  /** Los vigentes de una compra. */
  deLaCompra(compraId: string): Promise<MovimientoDeLote[]>;
  /** Los vigentes de un traslado, por renglón. */
  delTraslado(trasladoId: string): Promise<MovimientoDeLote[]>;
  /** Las cabezas del lote dadas de baja por muerte (con documento de baja, no anotadas en el día). */
  muertesPorBaja(loteId: string): Promise<number>;
  /** El tipo y la causa de las bajas del lote, por id de la baja. */
  bajasDelLote(loteId: string): Promise<Map<string, BajaDelMovimiento>>;
  agregar(movimientos: MovimientoDeLote[]): Promise<void>;
  guardarAnulacion(movimientos: MovimientoDeLote[]): Promise<void>;
}
