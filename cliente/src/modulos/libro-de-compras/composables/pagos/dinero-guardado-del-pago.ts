import type { FormaGuardada, OpcionesDePago, OrigenDelEfectivo, PagoDeCompra } from '../../servicios/pagos.api';
import { TEXTOS_DEL_PAGO as textos } from '../../textos-de-compras-pagadas';
import type { OpcionDeRadio } from './opciones-del-pago';

/** Lo que el efectivo de un pago hace con el dinero guardado, según lo que diga el servidor. */
export type GuardadoDelPago = OpcionesDePago['dineroGuardado'];

interface ComoSeUsa {
  devolucion?: boolean;
  aclarar?: boolean;
}

/** «¿De dónde salió?» se pregunta solo si hay dinero guardado y además cajas con turno. */
export const preguntaDeDondeSalio = (guardado: GuardadoDelPago | undefined, forma: FormaGuardada | null): boolean =>
  forma === 'efectivo' && !!guardado?.lleva && guardado.conCajas;

function sinPermiso({ devolucion, aclarar }: ComoSeUsa): string {
  if (devolucion) return textos.sinPermisoAlDevolver;
  return aclarar ? textos.sinPermisoAlAclarar : textos.sinPermisoAlPagar;
}

/** La ayuda de «Efectivo de la empresa» y si se puede escoger; vacío si no toca el dinero guardado. */
export function efectivoSegunElGuardado(
  guardado: GuardadoDelPago | undefined,
  uso: ComoSeUsa,
): { ayuda?: string; deshabilitada?: boolean } {
  if (!guardado?.lleva) return {};
  // Con turnos, un pago puede salir de la caja: la pregunta de dónde salió decide.
  if (guardado.conCajas && !uso.devolucion) return {};
  if (!guardado.puedeSacar) return { ayuda: sinPermiso(uso), deshabilitada: true };
  return { ayuda: uso.devolucion ? textos.entraAlGuardado : textos.bajaDelGuardado };
}

export function opcionesDeOrigen(guardado: GuardadoDelPago, uso: ComoSeUsa): OpcionDeRadio<OrigenDelEfectivo>[] {
  const delGuardado = guardado.puedeSacar
    ? { ayuda: textos.bajaDelGuardado }
    : { ayuda: sinPermiso(uso), deshabilitada: true };
  return [
    { valor: 'guardado', texto: textos.delGuardado, ...delGuardado },
    { valor: 'turno', texto: textos.deLaCaja, ayuda: textos.anoteEnElTurno },
  ];
}

/** De dónde salió (o a dónde volvió) el dinero de un pago ya anotado; `null` si no hay más que decir. */
export function procedenciaDelGuardado(pago: PagoDeCompra): string | null {
  if (pago.conMovimientoGuardado) {
    return pago.sentido === 'pago' ? 'Salió del dinero guardado' : 'Entró al dinero guardado';
  }
  return pago.conDineroGuardado ? 'Salida anotada a mano en Dinero guardado' : null;
}
