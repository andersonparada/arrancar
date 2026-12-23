/** Quien pide una autorización, como lo lee quien la va a dar. */
export interface Solicitante {
  nombres: string;
  apellidos: string;
  usuario: string;
}

/** «Juan Pérez (jperez)»: el usuario distingue a dos personas con el mismo nombre; sin nombre, va solo el usuario. */
export function textoDelSolicitante({ nombres, apellidos, usuario }: Solicitante): string {
  const nombre = `${nombres} ${apellidos}`.trim();
  return nombre ? `${nombre} (${usuario})` : usuario;
}
