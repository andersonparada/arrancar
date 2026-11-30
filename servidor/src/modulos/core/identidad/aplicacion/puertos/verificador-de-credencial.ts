/** Lo que se escribe para comprobar quién es una segunda persona, sin abrir sesión (A-13). */
export interface CredencialAVerificar {
  usuario: string;
  contrasena: string;
  /** Con qué se agrupan los intentos: el límite es por usuario y por esta clave (por ejemplo, la caja). */
  claveDeLimite: string;
  /** Quien pide la verificación: sus intentos fallidos también se limitan, sin importar la clave ni el usuario. */
  solicitanteId: string;
  /** Empresa de quien pide: el tope global por usuario es por empresa, para que otra no pueda bloquearlo (CWE-645). */
  empresaId: string;
  /** Si el usuario trabaja en la empresa; si no, se responde igual que a una contraseña mala (CWE-204). */
  perteneceALaEmpresa: (usuarioId: string) => Promise<boolean>;
}

/**
 * Comprueba la contraseña de otra persona sin abrir una sesión ni dejar rastro en ella, con un límite de intentos
 * fallidos por usuario y clave, y otro global por usuario y por solicitante que no depende de la clave.
 */
export interface VerificadorDeCredencial {
  /**
   * @returns el id del usuario si el nombre y la contraseña coinciden, está activo y pertenece a la empresa.
   * @throws CredencialIncorrecta con el mismo mensaje sea cual sea el dato que no coincide.
   * @throws DemasiadosIntentosDeCredencial si ya se agotaron los intentos.
   */
  verificar(credencial: CredencialAVerificar): Promise<string>;
}
