/**
 * El hecho pendiente que otro evento deja sin efecto sin partida de por medio: el evento de ese nombre cuyos datos llevan
 * `valor` en `llave`. Si aún no se procesó, quien lo resuelve queda con error y se reprocesa.
 */
export interface PendienteQueResuelve {
  nombre: string;
  llave: string;
  valor: string;
  /** Lo que queda anotado en el hecho resuelto, que conserva su fecha. */
  nota: string;
}
