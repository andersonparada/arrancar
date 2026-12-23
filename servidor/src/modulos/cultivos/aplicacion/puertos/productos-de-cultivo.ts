import type { ArticuloDeProducto, DatosDeProducto } from '../../dominio/productos-de-cultivo.js';
import type { ProductoConCultivoDto, ProductoDeCultivoDto } from '../dto/producto-de-cultivo.dto.js';

/** Guarda la lista de productos de un cultivo. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioProductosDeCultivo {
  /** Deja como productos del cultivo exactamente los recibidos. */
  reemplazar(cultivoId: string, empresaId: string, productos: readonly DatosDeProducto[]): Promise<void>;
}

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasDeProductosDeCultivo {
  /** @throws RecursoNoEncontrado si el cultivo no existe o no es de la empresa. */
  listar(cultivoId: string): Promise<ProductoDeCultivoDto[]>;
  /** Los productos de todos los cultivos de la empresa, con el nombre de su cultivo (para exportar). */
  listarTodos(): Promise<ProductoConCultivoDto[]>;
  /** Los cultivos que tienen algún producto ligado a un destino: solo en ellos se propone el destino del ciclo. */
  cultivosConDestino(): Promise<string[]>;
}

/** Lo que Cultivos necesita saber de Inventarios y de sus destinos para validar productos, siempre con la RLS. */
export interface CatalogoParaProductos {
  /** Los artículos de la empresa con esos ids; los que no ve, no vienen. */
  articulos(ids: readonly string[]): Promise<ArticuloDeProducto[]>;
  /** @throws RecursoNoEncontrado si algún destino no existe o no es de la empresa. */
  exigirDestinos(ids: readonly string[]): Promise<void>;
}
