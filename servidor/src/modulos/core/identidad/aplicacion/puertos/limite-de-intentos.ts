/** Cuenta los intentos fallidos por clave y bloquea la clave cuando se pasan del máximo en la ventana. */
export interface LimiteDeIntentos {
  /** @returns los segundos que faltan para poder intentar de nuevo, o `null` si la clave está disponible. */
  segundosDeEspera(clave: string): Promise<number | null>;
  registrarFallo(clave: string): Promise<void>;
  /**
   * Revisa el límite y anota el intento en una sola operación, sin esperas de por medio (CWE-367): así las solicitudes
   * simultáneas no ven todas el contador en cero. El intento cuenta como fallo hasta que se llame a `liberar`.
   * @returns los segundos de espera si la clave está bloqueada (y no anota nada), o `null` si se reservó el intento.
   */
  reservar(clave: string): Promise<number | null>;
  /** Devuelve el último intento reservado de la clave (el intento salió bien). */
  liberar(clave: string): Promise<void>;
  /** Olvida los fallos de la clave (el intento salió bien). */
  limpiar(clave: string): Promise<void>;
}
