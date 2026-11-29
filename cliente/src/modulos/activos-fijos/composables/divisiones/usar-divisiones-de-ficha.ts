import type { ActivoFicha } from '../../servicios/activos.api';
import { usarAnulacionDeDivision } from './usar-anulacion-de-division';
import { usarDivisionDeActivo, usarSeparacionDeActivo } from './usar-division-de-activo';

/** Dividir, separar en unidades y anular divisiones del activo de la ficha; `cargar` vuelve a traerla después de cada una. */
export function usarDivisionesDeFicha(activo: () => ActivoFicha | null, cargar: () => Promise<void>) {
  return {
    division: usarDivisionDeActivo(activo, cargar),
    separacion: usarSeparacionDeActivo(activo, cargar),
    anulacionDeDivision: usarAnulacionDeDivision(cargar),
  };
}
