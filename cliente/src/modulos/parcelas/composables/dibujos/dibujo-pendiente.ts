/**
 * El dibujo que aún no se ha enviado, en la pestaña (`sessionStorage`): aguanta una recarga o una sesión vencida, no el
 * cierre de la app. Cambiar de almacén (PA-6m) solo toca este archivo. Sin Vue.
 */
import type { Caminata, Envio } from './caminata';

export interface DibujoPendiente {
  parcelaId: string;
  parcelaCodigo: string;
  caminata: Caminata;
  envio: Envio;
}

export type AlmacenDeLaPestana = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Solo lo recupera la misma persona en la misma empresa; hay un pendiente a la vez. */
export interface DuenoDelDibujo {
  usuarioId: string | undefined;
  empresaId: string | undefined;
}

function intentar<T>(accion: () => T): T | null {
  try {
    return accion();
  } catch {
    return null;
  }
}

export function dibujoPendienteDe(
  dueno: () => DuenoDelDibujo,
  almacen: AlmacenDeLaPestana | null = intentar(() => globalThis.sessionStorage ?? null),
) {
  const con = <T>(accion: (llave: string) => T): T | null => {
    const { usuarioId, empresaId } = dueno();
    if (!usuarioId || !empresaId) return null;
    return intentar(() => accion(`arrancar.dibujo.sin-enviar:${usuarioId}:${empresaId}`));
  };
  return {
    leer: () => con((llave) => JSON.parse(almacen?.getItem(llave) ?? 'null') as DibujoPendiente | null),
    guardar: (pendiente: DibujoPendiente) => void con((llave) => almacen?.setItem(llave, JSON.stringify(pendiente))),
    borrar: () => void con((llave) => almacen?.removeItem(llave)),
  };
}

export type AlmacenDeDibujoPendiente = ReturnType<typeof dibujoPendienteDe>;
