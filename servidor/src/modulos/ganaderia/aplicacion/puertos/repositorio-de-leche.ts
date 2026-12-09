import type { ControlLechero, ControlLecheroId } from '../../dominio/control-lechero.js';
import type { Ordeno, OrdenoId } from '../../dominio/ordeno.js';

/** Un ordeño guardado con quién lo registró (para reconocer el reintento de la misma persona). */
export interface OrdenoGuardado {
  ordeno: Ordeno;
  registradoPor: string | null;
}

/**
 * Guarda y recupera los ordeños con sus entregas, para modificarlos. La seguridad por empresa y por finca (RLS) limita
 * lo que se ve; el único (finca, fecha, turno, especie) lo hace respetar la base.
 */
export interface RepositorioOrdenos {
  buscar(id: OrdenoId): Promise<Ordeno | null>;
  /** El ordeño que ya creó esa clave de captura, entre los que el operador ve. */
  buscarPorClave(claveDeCaptura: string): Promise<OrdenoGuardado | null>;
  /**
   * Guarda el ordeño; devuelve falso si no se guardó por chocar con la misma clave de captura.
   * @throws RecursoDuplicado si la finca ya tiene un ordeño de esa especie ese día y turno.
   */
  agregar(ordeno: Ordeno): Promise<boolean>;
  /** Guarda los datos del ordeño y reemplaza sus entregas. */
  guardar(ordeno: Ordeno): Promise<void>;
  /** Quita el ordeño y sus entregas. */
  eliminar(ordeno: Ordeno): Promise<void>;
}

/** Un control guardado con quién lo registró (para reconocer el reintento de la misma persona). */
export interface ControlGuardado {
  control: ControlLechero;
  registradoPor: string | null;
}

/** Guarda y recupera los controles lecheros para modificarlos (RLS por empresa y por la finca de la hembra). */
export interface RepositorioControlesLecheros {
  buscar(id: ControlLecheroId): Promise<ControlLechero | null>;
  /** El control que ya creó esa clave de captura, entre los que el operador ve. */
  buscarPorClave(claveDeCaptura: string): Promise<ControlGuardado | null>;
  /** Guarda el control; devuelve falso si no se guardó por chocar con la misma clave de captura. */
  agregar(control: ControlLechero): Promise<boolean>;
  guardar(control: ControlLechero): Promise<void>;
  eliminar(control: ControlLechero): Promise<void>;
}
