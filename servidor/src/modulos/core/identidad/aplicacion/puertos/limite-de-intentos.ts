/** Cuenta los intentos fallidos por clave y bloquea la clave cuando se pasan del máximo en la ventana. */
export interface LimiteDeIntentos {
  /** @returns los segundos que faltan para poder intentar de nuevo, o `null` si la clave está disponible. */
  segundosDeEspera(clave: string): Promise<number | null>;
  registrarFallo(clave: string): Promise<void>;
  /** Olvida los fallos de la clave (el intento salió bien). */
  limpiar(clave: string): Promise<void>;
}
