/**
 * La venta que se envió y no se sabe si quedó guardada, en la pestaña con su clave de idempotencia: recargar o una
 * sesión vencida borran la memoria, y sin esto se volvería a cobrar con otra clave. Sin Vue.
 */
import type { VentaPedida } from '../servicios/ventas.api';
import type { LineaDelCarrito } from './edicion-de-venta';

export interface VentaPendiente {
  /** Tal como se envió; en «Venta con factura» lleva además los datos de la factura. */
  cuerpo: VentaPedida;
  /** El carrito, para volver a mostrarlo. */
  lineas: LineaDelCarrito[];
}

export type AlmacenDeLaPestana = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Solo la recupera la misma persona, en la misma empresa y en la misma pantalla. */
export interface DuenoDeLaVenta {
  usuarioId: string | undefined;
  empresaId: string | undefined;
}

export interface AlmacenDeVentaPendiente {
  leer(): VentaPendiente | null;
  guardar(pendiente: VentaPendiente): void;
  borrar(): void;
}

export type PantallaDeVenta = 'mostrador' | 'factura';

/** Sin almacenamiento, la venta sin confirmar solo dura mientras la página siga abierta. */
function intentar<T>(accion: () => T): T | null {
  try {
    return accion();
  } catch {
    return null;
  }
}

/** El dueño se pregunta en cada uso: quien entra después no ve ni borra la venta del anterior. */
export function ventaPendienteDe(
  pantalla: PantallaDeVenta,
  dueno: () => DuenoDeLaVenta,
  almacen: AlmacenDeLaPestana | null = intentar(() => globalThis.sessionStorage ?? null),
): AlmacenDeVentaPendiente {
  const clave = (): string | null => {
    const { usuarioId, empresaId } = dueno();
    return usuarioId && empresaId ? `arrancar.venta.sin-confirmar:${pantalla}:${usuarioId}:${empresaId}` : null;
  };
  const con = <T>(accion: (llave: string) => T): T | null => {
    const llave = clave();
    return llave ? intentar(() => accion(llave)) : null;
  };
  return {
    leer: () => con((llave) => JSON.parse(almacen?.getItem(llave) ?? 'null') as VentaPendiente | null),
    guardar: (pendiente) => void con((llave) => almacen?.setItem(llave, JSON.stringify(pendiente))),
    borrar: () => void con((llave) => almacen?.removeItem(llave)),
  };
}
