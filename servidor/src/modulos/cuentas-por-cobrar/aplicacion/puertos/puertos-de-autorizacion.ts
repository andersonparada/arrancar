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
