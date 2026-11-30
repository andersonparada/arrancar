import type { Inventario } from '../../dominio/inventario.js';
import type { AutorDelConteo, LineaDeInventario } from '../../dominio/linea-de-inventario.js';

/** Un sobrante por registrar. */
export interface NuevoSobrante {
  inventarioId: string;
  empresaId: string;
  descripcion: string;
  codigoLeido: string | null;
}

/** Guarda y recupera los inventarios físicos con sus líneas. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioInventarios {
  /** Agrega el inventario con su lista esperada, en tandas. */
  agregar(inventario: Inventario, lineas: readonly LineaDeInventario[]): Promise<void>;
  /** El inventario bloqueado para cambiarlo (`FOR UPDATE`): cerrar o anular. */
  buscarBloqueando(id: string): Promise<Inventario | null>;
  /** El inventario con `FOR SHARE`: varios cuentan a la vez, pero nadie lo cierra ni lo anula mientras tanto. */
  buscarParaContar(id: string): Promise<Inventario | null>;
  guardar(inventario: Inventario): Promise<void>;
  /** El número del inventario en curso de la localidad (`null` = toda la empresa), si lo hay. */
  numeroEnCurso(localidadId: string | null): Promise<number | null>;
  linea(inventarioId: string, activoId: string): Promise<LineaDeInventario | null>;
  guardarLinea(linea: LineaDeInventario): Promise<void>;
  /** Deja como no encontradas las líneas pendientes; devuelve cuántas eran. */
  dejarPendientesComoNoEncontrados(inventarioId: string, autor: AutorDelConteo): Promise<number>;
  contarPendientes(inventarioId: string): Promise<number>;
  agregarSobrantes(sobrantes: readonly NuevoSobrante[]): Promise<string[]>;
}
