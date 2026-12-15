/** Lo que respondió una operación con clave de idempotencia, para devolverlo si se repite (en la transacción en curso). */
export interface RegistroDeOperaciones {
  /** El resultado guardado de esa clave, o `null` si no se usó. @throws RecursoDuplicado si la clave era de otra operación. */
  buscar(clave: string, operacion: string): Promise<unknown>;
  guardar(empresaId: string, entrada: { clave: string; operacion: string; resultado: unknown }): Promise<void>;
}
