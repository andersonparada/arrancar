import type { Activo } from './activo.js';
import { ActivoDeOtroModulo } from './errores-de-activo.js';

/** Quién entregó el activo: el módulo (`cultivos`) y el id del registro de allá (la plantación). */
export interface OrigenEntregado {
  modulo: string;
  origenId: string;
}

/** Lo que se guarda en el activo cuando lo creó la orden de otro módulo; nulo si nació en Activos fijos. */
export interface OrigenAjenoDeActivo {
  moduloDeOrigen: string | null;
  origenId: string | null;
}

/** El origen como se guarda: los dos datos juntos o los dos nulos. */
export function columnasDeOrigen(origen: OrigenEntregado | null | undefined): OrigenAjenoDeActivo {
  return { moduloDeOrigen: origen?.modulo ?? null, origenId: origen?.origenId ?? null };
}

/** Si otro módulo creó el activo con su orden (`recibir_activo_de_origen`). */
export function esDeOtroModulo(activo: Activo): boolean {
  return activo.instantanea().moduloDeOrigen !== null;
}

/**
 * Lo que Activos fijos no hace con un activo ajeno: anularlo, darlo de baja, cambiarle el costo o devolverlo a
 * construcción. Solo el módulo dueño lo hace, con sus órdenes.
 * @throws ActivoDeOtroModulo si el activo viene de la orden de otro módulo.
 */
export function exigirSinOrigenAjeno(activo: Activo): void {
  if (esDeOtroModulo(activo)) throw new ActivoDeOtroModulo();
}
