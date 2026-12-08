import type { FormaDeVenta, FormaDeVentaId } from '../../dominio/forma-de-venta.js';
import type { FormaDeVentaDto } from '../dto/forma-de-venta.dto.js';

/** Guarda y recupera las formas de venta con sus cajas y usuarios. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioFormas {
  buscar(id: FormaDeVentaId): Promise<FormaDeVenta | null>;
  agregar(forma: FormaDeVenta): Promise<void>;
  /** Guarda la forma y deja sus cajas y usuarios tal como están en la entidad. */
  guardar(forma: FormaDeVenta): Promise<void>;
  /** Quita la forma con sus cajas y usuarios; si tiene ventas, la base lo impide. */
  eliminar(forma: FormaDeVenta): Promise<void>;
}

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasFormas {
  listar(): Promise<FormaDeVentaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(formaId: string): Promise<FormaDeVentaDto>;
}

/** Lo que una forma referencia o necesita saber fuera de sí misma. */
export interface ReferenciasDeForma {
  /** Si todas estas cajas existen y se ven. */
  cajasExisten(ids: readonly string[]): Promise<boolean>;
  /** Cuáles de estas cajas ve quien consulta (las que existen y su alcance deja ver). */
  cajasVisibles(ids: readonly string[]): Promise<string[]>;
  /** Si todos estos usuarios pertenecen a la empresa. */
  sonDeLaEmpresa(usuarioIds: readonly string[], empresaId: string): Promise<boolean>;
  /** §3.9: tiene NIT de contribuyente o historial fiscal, aunque Libro de compras esté apagado. */
  estaInscrita(empresaId: string): Promise<boolean>;
}
