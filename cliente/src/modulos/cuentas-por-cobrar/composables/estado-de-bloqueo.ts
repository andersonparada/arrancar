const CLAVE = 'arrancar.mostrador.bloqueado';

/** Lo que se usa del almacenamiento del navegador; en pruebas se reemplaza por uno en memoria. */
export type AlmacenDeBloqueo = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * El almacenamiento del navegador, compartido entre pestañas y que sobrevive al cierre (una pestaña nueva o reabrir la PWA no
 * saltan el bloqueo), o `null` si no se puede usar.
 */
export function almacenDeBloqueo(): AlmacenDeBloqueo | null {
  try {
    return globalThis.localStorage ?? null;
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

/** Nombre de la ruta del mostrador, la única que se puede ver con la sesión bloqueada. */
export const RUTA_DEL_MOSTRADOR = 'cuentas-por-cobrar.mostrador';

/**
 * Guardia global: con la sesión bloqueada solo se puede ir al mostrador (donde está la pantalla de desbloqueo).
 * @returns el nombre de ruta al que hay que mandar, o `null` si el paso está permitido.
 */
export function desvioPorBloqueo(
  almacen: AlmacenDeBloqueo | null,
  usuarioId: string | undefined,
  destino: string | symbol | undefined,
): string | null {
  if (!hayBloqueo(almacen, usuarioId)) return null;
  return destino === RUTA_DEL_MOSTRADOR ? null : RUTA_DEL_MOSTRADOR;
}
