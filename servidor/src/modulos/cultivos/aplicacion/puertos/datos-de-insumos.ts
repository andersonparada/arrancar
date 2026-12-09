import type { DatosDeInsumo } from '../../dominio/datos-de-insumo.js';
import type { DatosDeInsumoDto } from '../dto/datos-de-insumo.dto.js';

/** Guarda los datos de los insumos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioDatosDeInsumos {
  /** Crea los datos del artículo o reemplaza los que ya tenía. */
  guardar(empresaId: string, datos: DatosDeInsumo): Promise<void>;
}

/** Lecturas para pantallas: devuelven datos planos. */
export interface ConsultasDeDatosDeInsumos {
  listar(): Promise<DatosDeInsumoDto[]>;
  /** Nulo si el artículo todavía no tiene datos de insumo. */
  obtener(articuloId: string): Promise<DatosDeInsumoDto | null>;
  /** @throws RecursoNoEncontrado si el artículo no existe o no es de la empresa. */
  exigirArticulo(articuloId: string): Promise<void>;
}
