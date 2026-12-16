/** Por qué un rol no se puede eliminar, dicho en la tarjeta; vacío si no hay impedimento visible. */
export function motivoParaNoEliminarRol(totalUsuarios: number): string {
  if (totalUsuarios <= 0) return '';
  const quienes = totalUsuarios === 1 ? 'Lo tiene 1 usuario' : `Lo tienen ${totalUsuarios} usuarios`;
  return `No se puede eliminar: ${quienes}. Quíteselo en Usuarios y vuelva a intentar.`;
}
