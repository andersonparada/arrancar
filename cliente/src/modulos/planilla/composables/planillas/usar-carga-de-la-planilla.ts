import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { pagaDiasTrabajados } from './detalles-de-planilla';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { filtroDeGoces } from './ausentes-por-vacaciones';
import { apiNovedades, type Novedad } from '../../servicios/novedades.api';
import { apiPagos } from '../../servicios/pagos.api';
import type { Pago } from '../../servicios/pagos.tipos';
import { apiRevisionDePlanilla, type RevisionDeLaPlanilla } from '../../servicios/revision.api';
import {
  apiPlanillas,
  type ComputoDeFiniquito,
  type FichaDeAprobacion,
  type JornadasDeLaPlanilla,
  type Planilla,
  type Recibo,
} from '../../servicios/planillas.api';

/** Todo lo que muestra la ficha de una planilla. */
export interface DatosDeLaFicha {
  planilla: Planilla;
  recibos: Recibo[];
  cambios: FichaDeAprobacion | null;
  novedades: Novedad[];
  /** Las ausencias del grupo que tocan el período de una ordinaria, para decir quién está de vacaciones. */
  delPeriodo: Novedad[];
  /** Los pagos de la planilla; `null` si quien mira no puede verlos. */
  pagos: Pago[] | null;
  /** El detalle de cada prestación de un finiquito; `null` en las demás planillas. */
  computos: ComputoDeFiniquito[] | null;
  /** Jornadas de cuadrilla sin pagar; `null` en un finiquito o una planilla ya cerrada. */
  jornadas: JornadasDeLaPlanilla | null;
  /** Lo que se avisa antes de aprobar; `null` si la planilla no está calculada. */
  revision: RevisionDeLaPlanilla | null;
}

/** La ficha de cambios solo tiene sentido mientras la planilla espera o ya tuvo aprobación. */
const conFichaDeCambios = (planilla: Planilla): boolean =>
  planilla.estado === 'calculada' || planilla.estado === 'aprobada';

/** Un finiquito y una de vacaciones no pagan días trabajados, y en una planilla cerrada ya no hay nada que repartir para ella. */
const conJornadas = (planilla: Planilla): boolean =>
  pagaDiasTrabajados(planilla.tipo) && (planilla.estado === 'borrador' || planilla.estado === 'calculada');

/** Solo una ordinaria vigente avisa de vacaciones; si no llega, la ficha sigue sin el aviso. */
const delPeriodoDe = (planilla: Planilla, puedeVerNovedades: boolean): Promise<Novedad[]> | Novedad[] =>
  puedeVerNovedades && planilla.tipo === 'ordinaria' && planilla.estado !== 'anulada'
    ? apiNovedades.listar(filtroDeGoces(planilla)).catch(() => [])
    : [];

/** Trae la planilla con sus recibos, sus cambios y sus novedades; estos dos últimos pueden faltar sin romper la ficha. */
async function traerLaFicha(
  planillaId: string,
  puede: { novedades: boolean; pagos: boolean },
): Promise<DatosDeLaFicha> {
  const planilla = await apiPlanillas.obtener(planillaId);
  const [recibos, cambios, novedades, pagos, computos, jornadas, revision, delPeriodo] = await Promise.all([
    apiPlanillas.recibos(planillaId),
    conFichaDeCambios(planilla) ? apiPlanillas.cambios(planillaId).catch(() => null) : null,
    puede.novedades ? apiNovedades.deLaPlanilla(planillaId).catch(() => []) : [],
    puede.pagos ? apiPagos.listar({ planillaId }).catch(() => null) : null,
    planilla.tipo === 'finiquito' ? apiPlanillas.computos(planillaId).catch(() => []) : null,
    conJornadas(planilla) ? apiPlanillas.jornadasDeCuadrilla(planillaId).catch(() => null) : null,
    planilla.estado === 'calculada' ? apiRevisionDePlanilla.obtener(planillaId).catch(() => null) : null,
    delPeriodoDe(planilla, puede.novedades),
  ]);
  return { planilla, recibos, cambios, novedades, pagos, computos, jornadas, revision, delPeriodo };
}

/** La ficha de una planilla, que se vuelve a traer entera después de cada acción. */
export function usarCargaDeLaPlanilla(planillaId: string) {
  const sesion = usarSesion();
  const puede = { novedades: sesion.puede('planilla.novedades.ver'), pagos: sesion.puede('planilla.pagos.ver') };
  const carga = usarCarga<DatosDeLaFicha | null>(
    () => traerLaFicha(planillaId, puede),
    null,
    'No se pudo cargar la planilla.',
  );
  return { ficha: carga.datos, cargando: carga.cargando, fallo: carga.fallo, recargar: carga.cargar };
}
