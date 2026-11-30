const CLAVE = 'arrancar.mostrador.bloqueado';

/** Lo que se usa del almacenamiento del navegador; en pruebas se reemplaza por uno en memoria. */
export type AlmacenDeBloqueo = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** El almacenamiento de esta pestaña (se borra al cerrarla), o `null` si el navegador no lo deja usar. */
export function almacenDeLaPestana(): AlmacenDeBloqueo | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Anota que el mostrador de esta sesión quedó bloqueado. Sobrevive a recargar la página, a volver atrás y a salir y entrar
 * de la ruta: el bloqueo no vive solo en memoria, o cualquiera lo saltaría y vendería a nombre de otro (§4.8).
 */
export function marcarBloqueo(almacen: AlmacenDeBloqueo | null, usuarioId: string | undefined): void {
  if (!usuarioId) return;
  try {
    almacen?.setItem(CLAVE, usuarioId);
  } catch {
    // Sin almacenamiento el bloqueo solo dura mientras la página siga abierta.
  }
}

/** Quita la marca: alguien entró con su usuario y contraseña. */
export function quitarBloqueo(almacen: AlmacenDeBloqueo | null): void {
  try {
    almacen?.removeItem(CLAVE);
  } catch {
    // Nada que quitar.
  }
}

/** Si la sesión de este usuario quedó bloqueada; la marca de otro usuario no cuenta. */
export function hayBloqueo(almacen: AlmacenDeBloqueo | null, usuarioId: string | undefined): boolean {
  if (!usuarioId) return false;
  try {
    return almacen?.getItem(CLAVE) === usuarioId;
  } catch {
    return false;
  }
}
