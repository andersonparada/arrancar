/** Lo que se escribe para comprobar quién es una segunda persona, sin abrir sesión (A-13). */
export interface CredencialAVerificar {
  usuario: string;
  contrasena: string;
  /** Con qué se agrupan los intentos: el límite es por usuario y por esta clave (por ejemplo, la caja). */
  claveDeLimite: string;
}

/**
 * Comprueba la contraseña de otra persona sin abrir una sesión ni dejar rastro en ella, con un límite de intentos
 * fallidos por usuario y clave.
 */
export interface VerificadorDeCredencial {
  /**
   * @returns el id del usuario si el nombre y la contraseña coinciden y está activo.
   * @throws CredencialIncorrecta con el mismo mensaje sea cual sea el dato que no coincide.
   * @throws DemasiadosIntentosDeCredencial si ya se agotaron los intentos.
   */
  verificar(credencial: CredencialAVerificar): Promise<string>;
}
