import { useRouter } from 'vue-router';
import type { ActivoFicha } from '../../servicios/activos.api';
import { fichaTrasAnular } from './edicion-de-division';
import { usarAnulacionDeDivision } from './usar-anulacion-de-division';
import { usarDivisionDeActivo, usarSeparacionDeActivo } from './usar-division-de-activo';

/**
 * Dividir, separar en unidades y anular divisiones del activo de la ficha; `cargar` vuelve a traerla después de cada una.
 * Si se anula desde la ficha del activo nuevo (que desaparece), lleva a la ficha del original.
 */
export function usarDivisionesDeFicha(activo: () => ActivoFicha | null, cargar: () => Promise<void>) {
  const router = useRouter();
  async function tras(division: Parameters<typeof fichaTrasAnular>[0]): Promise<void> {
    const original = fichaTrasAnular(division, activo()?.id ?? '');
    if (original) await router.replace({ name: 'activos-fijos.activos.ficha', params: { activoId: original } });
    else await cargar();
  }
  return {
    division: usarDivisionDeActivo(activo, cargar),
    separacion: usarSeparacionDeActivo(activo, cargar),
    anulacionDeDivision: usarAnulacionDeDivision(tras),
  };
}
