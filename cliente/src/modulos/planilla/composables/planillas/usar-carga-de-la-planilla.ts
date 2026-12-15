import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiNovedades, type Novedad } from '../../servicios/novedades.api';
import { apiPlanillas, type FichaDeAprobacion, type Planilla, type Recibo } from '../../servicios/planillas.api';

/** Todo lo que muestra la ficha de una planilla. */
export interface DatosDeLaFicha {
  planilla: Planilla;
  recibos: Recibo[];
  cambios: FichaDeAprobacion | null;
  novedades: Novedad[];
}

/** La ficha de cambios solo tiene sentido mientras la planilla espera o ya tuvo aprobación. */
const conFichaDeCambios = (planilla: Planilla): boolean =>
  planilla.estado === 'calculada' || planilla.estado === 'aprobada';

/** Trae la planilla con sus recibos, sus cambios y sus novedades; estos dos últimos pueden faltar sin romper la ficha. */
async function traerLaFicha(planillaId: string, puedeVerNovedades: boolean): Promise<DatosDeLaFicha> {
  const planilla = await apiPlanillas.obtener(planillaId);
  const [recibos, cambios, novedades] = await Promise.all([
    apiPlanillas.recibos(planillaId),
    conFichaDeCambios(planilla) ? apiPlanillas.cambios(planillaId).catch(() => null) : null,
    puedeVerNovedades ? apiNovedades.deLaPlanilla(planillaId).catch(() => []) : [],
  ]);
  return { planilla, recibos, cambios, novedades };
}

/** La ficha de una planilla, que se vuelve a traer entera después de cada acción. */
export function usarCargaDeLaPlanilla(planillaId: string) {
  const puedeVerNovedades = usarSesion().puede('planilla.novedades.ver');
  const carga = usarCarga<DatosDeLaFicha | null>(
    () => traerLaFicha(planillaId, puedeVerNovedades),
    null,
    'No se pudo cargar la planilla.',
  );
  return { ficha: carga.datos, cargando: carga.cargando, fallo: carga.fallo, recargar: carga.cargar };
}
