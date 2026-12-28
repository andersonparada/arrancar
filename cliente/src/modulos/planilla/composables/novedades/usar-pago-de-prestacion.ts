import { computed, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { Concepto } from '../../servicios/conceptos.api';
import { apiNovedades } from '../../servicios/novedades.api';
import type { Planilla } from '../../servicios/planillas.api';
import type { Trabajador } from '../../servicios/trabajadores.api';
import { usarAccionConVentana } from '../planillas/usar-accion-con-ventana';
import {
  conceptosDePrestacion,
  conPeriodoPropuesto,
  datosDelPago,
  pagoCerrado,
  pagoNuevo,
  pagoPorRevisar,
  prestacionDelConcepto,
  problemasDelPago,
  type EdicionDePago,
} from './edicion-de-pago-de-prestacion';
import { avisosDelPeriodo } from './periodo-de-prestacion';
import { usarAvisosDelPago } from './usar-avisos-del-pago';

interface Listas {
  conceptos: Ref<Concepto[]>;
  personas: Ref<Trabajador[]>;
}

/** Las personas activas del grupo de la planilla y los conceptos que pagan aguinaldo o Bono 14. */
function usarOpcionesDelPago(planilla: Ref<Planilla | null>, listas: Listas) {
  return {
    conceptos: computed(() => conceptosDePrestacion(listas.conceptos.value)),
    personas: computed(() =>
      listas.personas.value.filter((p) => p.activo && p.grupoDePagoId === planilla.value?.grupoDePagoId),
    ),
    prestacionDe: (edicion: EdicionDePago) =>
      prestacionDelConcepto(listas.conceptos.value.find((c) => c.id === edicion.conceptoId)),
  };
}

type Prestacion = ReturnType<ReturnType<typeof usarOpcionesDelPago>['prestacionDe']>;

/** El período propuesto según la fecha y el concepto, y los avisos del período que quedó escrito. */
function usarPeriodoDelPago(edicion: Ref<EdicionDePago>, prestacionDe: (edicion: EdicionDePago) => Prestacion) {
  watch(
    () => [edicion.value.conceptoId, edicion.value.fecha],
    () => (edicion.value = conPeriodoPropuesto(edicion.value, prestacionDe(edicion.value))),
  );
  return computed(() => {
    const prestacion = prestacionDe(edicion.value);
    if (prestacion === null || !edicion.value.fecha || !edicion.value.periodo) return [];
    return avisosDelPeriodo({ prestacion, fecha: edicion.value.fecha, periodo: edicion.value.periodo });
  });
}

/**
 * El pago de aguinaldo o de Bono 14 como novedad de monto de una planilla en borrador: pide el concepto, la persona, la
 * fecha, el monto y el período que paga, que propone según la fecha y la persona puede cambiar (§26.7).
 */
export function usarPagoDePrestacion(planilla: Ref<Planilla | null>, listas: Listas, recargar: () => Promise<void>) {
  const sesion = usarSesion();
  const opciones = usarOpcionesDelPago(planilla, listas);
  const accion = usarAccionConVentana({
    cerrada: pagoCerrado,
    validar: (edicion) => problemasDelPago(edicion, opciones.prestacionDe(edicion)),
    enviar: (edicion) => apiNovedades.registrarEnLaPlanilla(planilla.value?.id ?? '', [datosDelPago(edicion)]),
    exito: () => 'Pago registrado como novedad: entra al calcular la planilla.',
    alTerminar: recargar,
  });
  const avisos = usarAvisosDelPago(
    () => {
      const datos = pagoPorRevisar(accion.edicion.value, opciones.prestacionDe(accion.edicion.value));
      return datos && { planillaId: planilla.value?.id ?? '', datos };
    },
    usarPeriodoDelPago(accion.edicion, opciones.prestacionDe),
  );
  const puede = computed(() => sesion.puede('planilla.montos.ver') && sesion.puede('planilla.novedades.crear'));
  return { ...accion, ...opciones, avisos, puede, abrir: () => accion.abrir(pagoNuevo(planilla.value?.hasta ?? '')) };
}
