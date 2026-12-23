/** Qué recursos de auditoría guardan datos sensibles y qué permiso da derecho a verlos. */
export interface RecursosSensibles {
  /** Permiso que exige el recurso, o `undefined` si no es sensible. */
  permisoDe(recurso: string): string | undefined;
  /** Si el recurso oculta hasta la existencia de sus entradas a quien no tiene el permiso. */
  ocultaExistencia(recurso: string): boolean;
  /** Si el contenido pide, además del permiso, ver por entero lo que resume. */
  exigeVerTodo(recurso: string): boolean;
}
