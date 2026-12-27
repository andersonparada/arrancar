/** Lo que falta en una ventana de autorización, por campo. Sin Vue. */
export function faltanEnLasCredenciales({ usuario, contrasena }: { usuario: string; contrasena: string }) {
  const errores: Record<string, string> = {};
  if (!usuario.trim()) errores.usuario = 'Escriba el usuario de quien autoriza.';
  if (!contrasena) errores.contrasena = 'Escriba la contraseña.';
  return errores;
}
