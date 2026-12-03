/** Lo que se usa del servicio de sesión para entrar de nuevo. */
export interface ApiDeEntrada {
  iniciarSesion(usuario: string, contrasena: string): Promise<unknown>;
  cambiarEmpresa(empresaId: string): Promise<unknown>;
  cerrarSesion(): Promise<unknown>;
}

export const SIN_ACCESO_A_LA_EMPRESA = 'Esa persona no tiene acceso a esta empresa. Inicie sesión con otro usuario.';

/**
 * Abre la sesión de quien entra al mostrador y vuelve a fijar la empresa en que se vendía: la sesión nueva nace sin
 * empresa activa, y sin esto el mostrador se reiniciaría (perdiendo la venta) o cambiaría de empresa sin avisar. El
 * servidor cierra la sesión anterior al abrir la nueva. Si quien entra no tiene acceso a esa empresa, su sesión se cierra.
 * @param alRechazar lo que hace el cliente al quedar sin sesión (limpiar su estado).
 * @throws Error con `SIN_ACCESO_A_LA_EMPRESA` si no puede trabajar en la empresa.
 */
export async function entrarConservandoEmpresa(
  api: ApiDeEntrada,
  credenciales: { usuario: string; contrasena: string; empresaId: string | undefined },
  alRechazar: () => void,
): Promise<void> {
  await api.iniciarSesion(credenciales.usuario, credenciales.contrasena);
  if (!credenciales.empresaId) return;
  try {
    await api.cambiarEmpresa(credenciales.empresaId);
  } catch {
    await api.cerrarSesion().catch(() => undefined);
    alRechazar();
    throw new Error(SIN_ACCESO_A_LA_EMPRESA);
  }
}
