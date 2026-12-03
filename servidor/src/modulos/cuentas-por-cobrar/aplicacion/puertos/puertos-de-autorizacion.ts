/** Quién puede autorizar y cómo se comprueba que lo es, sin abrir sesión (§4.8). */
export interface PersonasDeLaEmpresa {
  /** Los usuarios activos de la empresa (sin soporte) que tienen el permiso. */
  conElPermiso(empresaId: string, permiso: string): Promise<string[]>;
  /** El usuario que se identifica con esa credencial, o `null` si no coincide. No abre sesión. */
  verificarCredencial(credencial: CredencialDeSegundaPersona): Promise<string | null>;
}

export interface CredencialDeSegundaPersona {
  usuario: string;
  contrasena: string;
}

/** La autorización ya usada: se guarda en `autorizaciones_de_caja`, con la caja directa. */
export interface AutorizacionDeFuncion {
  huellaDeLaOperacion: string;
  solicitadaPor: string;
  autorizadaPor: string;
  /** Quien pide es quien autoriza porque nadie más tiene el permiso. */
  autoaprobada: boolean;
}

export interface AutorizacionesDeFunciones {
  registrar(autorizacion: AutorizacionDeFuncion): Promise<string>;
}

/**
 * Si alguien es una persona de confianza reciente para autorizar: lo crearon, le dieron el permiso (rol, permiso o acceso
 * total) o otra persona le puso la contraseña hace poco. Cualquiera de esas vías permite fabricar a la segunda persona.
 * Lee con la transacción en curso (la auditoría es de la cuenta).
 */
export interface NovedadesDeAcceso {
  huboNovedadReciente(consulta: { usuarioId: string; permiso: string; dias: number }): Promise<boolean>;
}

/** Si en la cuenta alguien perdió acceso hace poco. Lee con la transacción en curso (la auditoría es de la cuenta). */
export interface PerdidasDeAcceso {
  /** `true` si en los últimos `dias` se quitó un rol o permiso, se inactivó un usuario o se le quitó una empresa. */
  huboPerdidaReciente(dias: number): Promise<boolean>;
}
