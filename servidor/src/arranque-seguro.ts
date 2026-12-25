/**
 * Lo que la aplicación en producción no debe tener al arrancar (R-7): la credencial del dueño de la base (con ella se
 * saltan las políticas entre cuentas) ni la contraseña de soporte. Las usan solo los servicios de un solo uso.
 */

export interface SecretosAjenos {
  readonly DATABASE_URL_PROPIETARIO?: string | undefined;
  readonly SUPERACCESO_CONTRASENA?: string | undefined;
}

export interface RolConectado {
  readonly superusuario: boolean;
  readonly saltaRls: boolean;
  readonly esDuenoDeLaBase: boolean;
}

/** Consulta del rol con que se conectó la aplicación. */
export const CONSULTA_DEL_ROL = `
  select r.rolsuper as superusuario, r.rolbypassrls as "saltaRls",
         pg_has_role(d.datdba, 'member') as "esDuenoDeLaBase"
    from pg_roles r, pg_database d
   where r.rolname = current_user and d.datname = current_database()`;

/** @returns las variables que sobran en el entorno de la aplicación, sin sus valores. */
export function secretosQueSobran(entorno: SecretosAjenos): string[] {
  return (['DATABASE_URL_PROPIETARIO', 'SUPERACCESO_CONTRASENA'] as const).filter((nombre) => !!entorno[nombre]);
}

/** @returns por qué el rol de `DATABASE_URL` no sirve para la aplicación; vacío si sirve. */
export function motivosDeRolInseguro(rol: RolConectado): string[] {
  return [
    ...(rol.superusuario ? ['es superusuario'] : []),
    ...(rol.saltaRls ? ['se salta Row Level Security'] : []),
    ...(rol.esDuenoDeLaBase ? ['es dueño de la base'] : []),
  ];
}

/** @throws Error que dice qué corregir, sin mostrar ningún valor. */
export function exigirArranqueSeguro(entorno: SecretosAjenos, rol: RolConectado): void {
  const sobran = secretosQueSobran(entorno);
  if (sobran.length > 0) {
    throw new Error(`En producción la aplicación no debe recibir ${sobran.join(' ni ')}. Quítelo de su servicio.`);
  }
  const motivos = motivosDeRolInseguro(rol);
  if (motivos.length > 0) {
    throw new Error(`El rol de DATABASE_URL ${motivos.join(', ')}: la aplicación debe conectarse con arrancar_app.`);
  }
}
