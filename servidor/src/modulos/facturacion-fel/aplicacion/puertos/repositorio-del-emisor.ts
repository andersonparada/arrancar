export interface DatosDelEmisor {
  esDePractica: boolean;
  correoDeCopia: string | null;
}

/** Los datos del emisor de la empresa de la transacción. */
export interface RepositorioDelEmisor {
  /** `null` si la empresa todavía no guardó nada. */
  obtener(): Promise<DatosDelEmisor | null>;
  /** Crea la fila o la cambia. */
  guardar(datos: DatosDelEmisor): Promise<void>;
  /** Cuántas conexiones tiene la empresa, en cualquier estado. */
  contarConexiones(): Promise<number>;
}
