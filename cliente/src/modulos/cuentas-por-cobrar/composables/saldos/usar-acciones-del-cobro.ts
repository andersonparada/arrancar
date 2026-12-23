import type { CobroConDetalle } from '../../servicios/tipos-de-cobros';
import { usarAnulacionDeCobro } from './usar-anulacion-de-cobro';
import { usarAnularAjuste } from './usar-anular-ajuste';
import { usarPermisosDeSaldos } from './usar-permisos-de-saldos';
import { usarQuitarDeCobro } from './usar-quitar-de-cobro';
import { usarQuitarRetencion } from './usar-quitar-retencion';

/** Lo que se puede hacer desde la ficha de un cobro: anularlo, quitar lo aplicado o una retención y anular una diferencia perdonada. */
export function usarAccionesDelCobro(cobro: () => CobroConDetalle | null, recargar: () => Promise<unknown>) {
  return {
    permisos: usarPermisosDeSaldos(),
    anulacion: usarAnulacionDeCobro(cobro, recargar),
    quitar: usarQuitarDeCobro(recargar),
    retencion: usarQuitarRetencion(recargar),
    ajuste: usarAnularAjuste(recargar),
  };
}

export type AccionesDelCobro = ReturnType<typeof usarAccionesDelCobro>;
