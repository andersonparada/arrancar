/** Lo que respondió una operación con clave de idempotencia, para devolverlo si se repite (en la transacción en curso). */
export interface RegistroDeOperaciones {
  /**
   * El resultado guardado de esa clave, o `null` si no se usó.
   * @param resumen Huella del contenido: con él, la misma clave con otro contenido se rechaza.
   * @throws RecursoDuplicado si la clave era de otra operación; ClaveConOtroContenido.
   */
  buscar(clave: string, operacion: string, resumen?: string): Promise<unknown>;
  guardar(
    empresaId: string,
    entrada: { clave: string; operacion: string; resultado: unknown; resumen?: string | undefined },
  ): Promise<void>;
}
