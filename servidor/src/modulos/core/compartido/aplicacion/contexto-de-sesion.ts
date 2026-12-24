export interface UsuarioSesion {
  id: string;
  usuario: string;
  nombre: string;
  esSuperacceso: boolean;
  /** Soporte le puso la contraseña: no usa la aplicación hasta cambiarla. */
  debeCambiarContrasena?: boolean;
}

export interface EmpresaSesion {
  id: string;
  nombre: string;
  cuentaId: string;
  cuentaNombre: string;
  /** NIT de la empresa, para los encabezados de lo que se imprime (vacío si aún no se registró). */
  nit?: string | null;
}

/** Lo que el servidor sabe de quién hace la petición y con qué empresa trabaja. */
export interface ContextoDeSesion {
  sesionId: string;
  usuario: UsuarioSesion;
  empresa: EmpresaSesion | null;
  /** Nombres de los roles del usuario en la cuenta (vacío si solo tiene permisos directos). */
  roles: readonly string[];
  modulosActivos: ReadonlySet<string>;
  permisos: ReadonlySet<string>;
  /** Recursos con alcance que el usuario ve completos (ver `politicaPorAlcance`). */
  recursosAlcanceTotal: readonly string[];
  /** Recursos con alcance cuyo permiso de asignar tiene el usuario (ver `operadorParaAsignar`). */
  recursosParaAsignar: readonly string[];
}

export interface SesionValidada {
  contexto: ContextoDeSesion;
  /** Nuevo vencimiento si la sesión se renovó en esta petición; la cookie debe renovarse igual. */
  renovadaHasta: Date | null;
}

/** Reconoce el token de la cookie; lo implementa el contexto de identidad. */
export interface ValidadorDeSesion {
  validar(token: string): Promise<SesionValidada | null>;
}
