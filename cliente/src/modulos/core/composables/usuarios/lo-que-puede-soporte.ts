/**
 * Lo que las pantallas de Usuarios y Roles ofrecen a soporte, según lo que dice el servidor. Para los usuarios de la
 * empresa (`null`) no cambia nada (SOP-1d).
 */
export interface AltaParaSoporte {
  altaTerminada: boolean;
  /** A quiénes les puede restablecer la contraseña; la regla es del servidor. */
  recuperables: string[];
  /** Cumplen en esta cuenta, pero otra de las suyas lo impide; el servidor dice por qué. */
  impedidos?: { usuarioId: string; motivo: string }[];
}

export interface AccionesSobreUsuario {
  /** Editarlo y darle roles y permisos. */
  administrar: boolean;
  /** El nombre del botón de la llave, o `null` si no se ofrece. */
  contrasena: 'Cambiar contraseña' | 'Restablecer contraseña' | null;
}

/** Con el alta terminada, soporte solo restablece contraseñas. */
export const soloRecupera = (alta: AltaParaSoporte | null): boolean => alta?.altaTerminada === true;

/** `esElMismo`: la propia se cambia siempre. */
export function accionesSobreUsuario(
  alta: AltaParaSoporte | null,
  usuarioId: string,
  esElMismo: boolean,
): AccionesSobreUsuario {
  if (!soloRecupera(alta)) return { administrar: true, contrasena: 'Cambiar contraseña' };
  if (esElMismo) return { administrar: false, contrasena: 'Cambiar contraseña' };
  const recuperable = alta!.recuperables.includes(usuarioId);
  return { administrar: false, contrasena: recuperable ? 'Restablecer contraseña' : null };
}

const USUARIOS =
  'Esta cuenta ya terminó su alta. Los usuarios, roles y permisos los administra la empresa. Soporte solo puede ' +
  'restablecer la contraseña a las personas que muestran el botón de la llave.';
const NADIE =
  'En esta cuenta no hay a quién restablecerle la contraseña desde soporte; lo hace alguien de la empresa con acceso total.';

export const AVISO_DE_ROLES = 'Esta cuenta ya terminó su alta. Los roles los administra la empresa.';

/** La explicación de arriba de Usuarios, o ninguna. `nombreDe` nombra a quien tiene un impedimento. */
export function avisoDeUsuarios(alta: AltaParaSoporte | null, nombreDe: (id: string) => string): string[] {
  if (!soloRecupera(alta)) return [];
  const { recuperables, impedidos = [] } = alta!;
  const porQueNo = impedidos.map(({ usuarioId, motivo }) => `${nombreDe(usuarioId)}: ${motivo}`);
  if (porQueNo.length) return [USUARIOS, ...porQueNo];
  return recuperables.length ? [USUARIOS] : [USUARIOS, NADIE];
}
