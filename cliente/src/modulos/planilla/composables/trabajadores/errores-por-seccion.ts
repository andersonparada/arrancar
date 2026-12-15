/**
 * Los errores del servidor que son de una sección del formulario (`trabajador.sexo`, `condicion.puestoId`…), sin el
 * prefijo, para que los campos de esa sección los reciban con el nombre que conocen.
 */
export function erroresDeSeccion(errores: Record<string, string>, prefijo: string): Record<string, string> {
  const inicio = `${prefijo}.`;
  return Object.fromEntries(
    Object.entries(errores)
      .filter(([campo]) => campo.startsWith(inicio))
      .map(([campo, mensaje]) => [campo.slice(inicio.length), mensaje]),
  );
}

/** Los errores que no caen en ningún campo conocido de la pantalla, para mostrarlos juntos y que no se pierdan. */
export function erroresSinCampo(errores: Record<string, string>, camposConocidos: string[]): string[] {
  return Object.entries(errores)
    .filter(([campo]) => !camposConocidos.some((conocido) => campo === conocido || campo.startsWith(`${conocido}.`)))
    .map(([, mensaje]) => mensaje);
}
