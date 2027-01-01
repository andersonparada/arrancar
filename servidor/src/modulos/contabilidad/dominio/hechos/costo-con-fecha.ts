/**
 * Lo que hace falta para saber de qué año es un costo manual de un activo fijo (CT-ORI-l). La regla supone que el gasto o
 * el ingreso de su contrapartida se contabilizó en el año de la fecha del costo.
 */
import type { HallazgoDeSalida } from './salidas-de-la-puente.js';

export interface CostoConFechaPropia {
  fechaDelCosto: string;
  /** Solo al anular: con qué evento se halla el registro del costo raíz y su clave. */
  raiz?: { salida: HallazgoDeSalida; clave: string };
}

export const ejercicioDe = (fecha: string): number => Number(fecha.slice(0, 4));

/**
 * La fecha que manda para el costo que registró ese evento: la propia del costo (versión 3) o, en la versión 2, la del día
 * en que se registró, porque con esa se abonó la contrapartida.
 */
export function fechaDelCostoRaiz({ datos }: { datos: object }, clave: string): string {
  const { costos, fecha } = datos as {
    costos?: { clasificacionId: string; fechaDelCosto?: string }[];
    fecha: string;
  };
  return costos?.find((costo) => costo.clasificacionId === clave)?.fechaDelCosto ?? fecha;
}
