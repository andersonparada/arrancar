import type { GrafoDeRecetas } from '../../dominio/circulo.js';
import type { DatosDeVersion, Receta, Version } from '../../dominio/receta.js';

export interface RepositorioDeRecetas {
  /** Toma el candado de las recetas de la empresa hasta el fin de la transacción: así no se cruzan dos publicaciones. */
  bloquearRecetas(): Promise<void>;
  buscar(id: string): Promise<Receta | null>;
  versiones(recetaId: string): Promise<Version[]>;
  /** Una versión por su identificador, con su receta. */
  version(versionId: string): Promise<{ receta: Receta; version: Version } | null>;
  /** Solo de los activos: uno inactivo no se ofrece para elegir. */
  nombresDeArticulos(articuloIds: readonly string[]): Promise<Map<string, string>>;
  /** La receta activa de cada artículo que se hace al vender. */
  recetasAlVender(articuloIds: readonly string[]): Promise<Receta[]>;
  /** Los artículos con una receta activa que se hace al vender y ya está en uso. */
  articulosAlVender(): Promise<string[]>;
  agregar(receta: Receta, empresaId: string): Promise<void>;
  guardar(receta: Receta): Promise<void>;
  eliminar(id: string): Promise<void>;
  /** Crea el borrador o reemplaza su contenido. */
  guardarBorrador(version: Version, empresaId: string): Promise<void>;
  publicar(versionId: string, vigenteDesde: string): Promise<void>;
  /**
   * Qué usa cada receta activa que no sea `exceptoRecetaId`: las versiones publicadas que rigen en `desde` o después.
   */
  grafo(desde: string, exceptoRecetaId: string): Promise<GrafoDeRecetas>;
  /** Los artículos de `articuloIds` que tienen una receta activa que se hace al vender. */
  hechosAlVender(articuloIds: readonly string[]): Promise<string[]>;
  /** Si el artículo sale de una versión publicada de una receta activa de varios productos. */
  saleDeUnaDeVarios(articuloId: string): Promise<boolean>;
  /** Si el artículo es ingrediente de una versión publicada de una receta activa. */
  seUsaComoIngrediente(articuloId: string): Promise<boolean>;
}

/** El contenido de una versión sin su identidad, para copiarla o compararla. */
export function contenidoDe(version: Version): DatosDeVersion {
  const { rendimiento, unidadId, manoDeObra, gastosIndirectos, diasDeVida, preparacion } = version;
  const { rendimientoNormal, renglones, productos } = version;
  return {
    ...{ rendimiento, unidadId, manoDeObra, gastosIndirectos, diasDeVida, preparacion },
    ...{ rendimientoNormal, renglones, productos },
  };
}
