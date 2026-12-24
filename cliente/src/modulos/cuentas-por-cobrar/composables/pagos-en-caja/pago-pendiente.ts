/**
 * El pago que se envió y no se sabe si entró, guardado en la pestaña con su clave de idempotencia: una sesión vencida
 * saca al cajero de la pantalla (y recargar borra la memoria), y sin esto lo volvería a cobrar con otra clave. Sin Vue.
 */
import type { SolicitudDePago } from '../../servicios/pagos-en-caja.api';
import type { EdicionDePago } from './edicion-de-pago';

export type SolicitudEnviada = SolicitudDePago & { claveDeIdempotencia: string };

export interface PagoPendiente {
  solicitud: SolicitudEnviada;
  /** Lo que estaba escrito, para volver a mostrarlo. */
  edicion: EdicionDePago;
}

export type AlmacenDePagos = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** De quién es el pago: solo lo recupera la misma persona en la misma empresa. */
export interface DuenoDelPago {
  usuarioId: string | undefined;
  empresaId: string | undefined;
}

function almacenDeLaPestana(): AlmacenDePagos | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

/** Sin almacenamiento, el pago pendiente solo dura mientras la página siga abierta. */
function intentar<T>(accion: () => T): T | null {
  try {
    return accion();
  } catch {
    return null;
  }
}

/** Leer, guardar y borrar el pago pendiente de ese usuario en esa empresa. */
export function pagoPendienteDe({ usuarioId, empresaId }: DuenoDelPago, almacen = almacenDeLaPestana()) {
  const clave = usuarioId && empresaId ? `arrancar.cobro-en-caja.sin-confirmar:${usuarioId}:${empresaId}` : null;
  return {
    leer(): PagoPendiente | null {
      return clave ? intentar(() => JSON.parse(almacen?.getItem(clave) ?? 'null') as PagoPendiente | null) : null;
    },
    guardar(pendiente: PagoPendiente): void {
      if (clave) intentar(() => almacen?.setItem(clave, JSON.stringify(pendiente)));
    },
    borrar(): void {
      if (clave) intentar(() => almacen?.removeItem(clave));
    },
  };
}
