import { computed, type Ref } from 'vue';
import {
  apiPlanillas,
  type FichaDeAprobacion,
  type JornadasDeLaPlanilla,
  type Planilla,
} from '../../servicios/planillas.api';
import type { RevisionDeLaPlanilla } from '../../servicios/revision.api';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { mostrarAdvertencias } from '../descuentos/avisos-de-descuentos';
import {
  AJUSTE_SOBRE_EL_PLAN,
  ajusteCerrado,
  datosDeAjuste,
  problemasDeAjuste,
  type EdicionDeAjuste,
} from './edicion-de-ajuste';
import {
  anulacionCerrada,
  aprobacionCerrada,
  datosDeAprobacion,
  motivosPedidos,
  numeroDePlanilla,
  problemasDeAnulacion,
  problemasDeAprobacion,
} from './edicion-de-planilla';
import { usarAccionConVentana } from './usar-accion-con-ventana';

/** Aprobar: la ventana resume la planilla y pide solo los motivos que la ficha de aprobación encontró. */
export function usarAprobacion(
  planilla: Ref<Planilla | null>,
  ficha: {
    cambios: Ref<FichaDeAprobacion | null>;
    jornadas: Ref<JornadasDeLaPlanilla | null>;
    revision?: Ref<RevisionDeLaPlanilla | null>;
  },
  recargar: () => Promise<void>,
) {
  const avisos = usarAvisos();
  const pedidos = computed(() => motivosPedidos(ficha.cambios.value, ficha.jornadas.value, ficha.revision?.value));
  const accion = usarAccionConVentana({
    cerrada: aprobacionCerrada,
    validar: (edicion) => problemasDeAprobacion(edicion, pedidos.value),
    enviar: (edicion) => apiPlanillas.aprobar(planilla.value?.id ?? '', datosDeAprobacion(edicion, pedidos.value)),
    exito: (aprobada) => `Planilla ${numeroDePlanilla(aprobada)} aprobada.`,
    // Lo que la aprobación avisa solo viene en su respuesta: la ficha, ya aprobada, no lo vuelve a traer.
    alTerminar: (aprobada) => {
      mostrarAdvertencias(avisos, aprobada.advertencias);
      return recargar();
    },
  });
  return { ...accion, pedidos, abrir: () => accion.abrir({ ...aprobacionCerrada(), abierta: true }) };
}

/** Anular una planilla aprobada: motivo y, si hace falta, otra fecha contable. */
export function usarAnulacion(planilla: Ref<Planilla | null>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const accion = usarAccionConVentana({
    cerrada: anulacionCerrada,
    validar: problemasDeAnulacion,
    enviar: (edicion) =>
      apiPlanillas.anular(planilla.value?.id ?? '', { motivo: edicion.motivo.trim(), fecha: edicion.fecha || null }),
    exito: (anulada) => `Planilla ${numeroDePlanilla(anulada)} anulada.`,
    alTerminar: (anulada) => {
      mostrarAdvertencias(avisos, anulada.advertencias);
      return recargar();
    },
  });
  return { ...accion, abrir: () => accion.abrir({ ...anulacionCerrada(), abierta: true }) };
}

/** Manda el ajuste; si sube sobre la cuota del plan, la ventana pasa a pedir el papel que lo permite. */
async function ajustarLinea(planillaId: string, edicion: EdicionDeAjuste) {
  try {
    const { reciboId, lineaId } = edicion;
    return await apiPlanillas.ajustarLinea({ planillaId, reciboId, lineaId }, datosDeAjuste(edicion));
  } catch (error) {
    if (error instanceof ErrorApi && error.codigo === AJUSTE_SOBRE_EL_PLAN) edicion.pidePeticion = true;
    throw error;
  }
}

/** Ajustar el monto de una línea de un recibo (solo en una planilla calculada), con su motivo. */
export function usarAjusteDeLinea(planilla: Ref<Planilla | null>, recargar: () => Promise<void>) {
  return usarAccionConVentana({
    cerrada: ajusteCerrado,
    validar: problemasDeAjuste,
    enviar: (edicion) => ajustarLinea(planilla.value?.id ?? '', edicion),
    exito: () => 'Línea ajustada: se recalcularon los aportes y el neto de esa persona.',
    alTerminar: recargar,
  });
}
