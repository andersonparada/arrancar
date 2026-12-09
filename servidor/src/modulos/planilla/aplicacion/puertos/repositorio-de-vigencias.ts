import type { NuevaCifra } from '../../dominio/cifras.js';

/**
 * Una de las tablas de cifras de la ley (toda la instalación, solo crece). Las tablas son chicas (decenas de filas),
 * así que se lee el historial completo y la vigencia se resuelve en el dominio.
 */
export interface RepositorioDeVigencias<F extends { id: string; version: number }> {
  /** Todo el historial. Corre dentro de la unidad de trabajo si hay una y, si no, directo sobre la base. */
  listar(): Promise<F[]>;
  /** Agrega una fila. La versión es 1 o la siguiente de la misma vigencia. Dentro de la unidad de trabajo. */
  agregar(nueva: NuevaCifra<F>): Promise<F>;
}
