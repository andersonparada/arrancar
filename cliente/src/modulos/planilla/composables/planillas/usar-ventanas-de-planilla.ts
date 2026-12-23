import { computed, type Ref } from 'vue';
import {
  apiPlanillas,
  type FichaDeAprobacion,
  type JornadasDeLaPlanilla,
  type Planilla,
} from '../../servicios/planillas.api';
import { ajusteCerrado, datosDeAjuste, problemasDeAjuste } from './edicion-de-ajuste';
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
  ficha: { cambios: Ref<FichaDeAprobacion | null>; jornadas: Ref<JornadasDeLaPlanilla | null> },
  recargar: () => Promise<void>,
) {
  const pedidos = computed(() => motivosPedidos(ficha.cambios.value, ficha.jornadas.value));
  const accion = usarAccionConVentana({
    cerrada: aprobacionCerrada,
    validar: (edicion) => problemasDeAprobacion(edicion, pedidos.value),
    enviar: (edicion) => apiPlanillas.aprobar(planilla.value?.id ?? '', datosDeAprobacion(edicion, pedidos.value)),
    exito: (aprobada) => `Planilla ${numeroDePlanilla(aprobada)} aprobada.`,
    alTerminar: recargar,
  });
  return { ...accion, pedidos, abrir: () => accion.abrir({ ...aprobacionCerrada(), abierta: true }) };
}

/** Anular una planilla aprobada: motivo y, si hace falta, otra fecha contable. */
export function usarAnulacion(planilla: Ref<Planilla | null>, recargar: () => Promise<void>) {
  const accion = usarAccionConVentana({
    cerrada: anulacionCerrada,
    validar: problemasDeAnulacion,
    enviar: (edicion) =>
      apiPlanillas.anular(planilla.value?.id ?? '', { motivo: edicion.motivo.trim(), fecha: edicion.fecha || null }),
    exito: (anulada) => `Planilla ${numeroDePlanilla(anulada)} anulada.`,
    alTerminar: recargar,
  });
  return { ...accion, abrir: () => accion.abrir({ ...anulacionCerrada(), abierta: true }) };
}

/** Ajustar el monto de una línea de un recibo (solo en una planilla calculada), con su motivo. */
export function usarAjusteDeLinea(planilla: Ref<Planilla | null>, recargar: () => Promise<void>) {
  return usarAccionConVentana({
    cerrada: ajusteCerrado,
    validar: problemasDeAjuste,
    enviar: (edicion) =>
      apiPlanillas.ajustarLinea(
        { planillaId: planilla.value?.id ?? '', reciboId: edicion.reciboId, lineaId: edicion.lineaId },
        datosDeAjuste(edicion),
      ),
    exito: () => 'Línea ajustada: se recalcularon los aportes y el neto de esa persona.',
    alTerminar: recargar,
  });
}
