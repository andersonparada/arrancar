import { computed, ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { FiltroDeFaltas } from '../../servicios/dias-de-cuadrilla.tipos';
import { textoDeFaltasEnPlanilla } from './edicion-de-faltas';
import { VARIABLE_DEL_SEPTIMO } from './septimo-con-falta';

/** Cuántas faltas esperan en el período de una planilla; solo para quien ve El día. */
export function usarAvisoDeFaltas(planilla: () => Required<FiltroDeFaltas>) {
  const { puede, config } = usarSesion();
  const cuantas = ref(0);

  watch(
    () => [planilla().desde, planilla().hasta, planilla().grupoDePagoId],
    async () => {
      if (!puede('planilla.dias-de-cuadrilla.ver')) return;
      const { desde, hasta, grupoDePagoId } = planilla();
      // Es un aviso: si no llega, la planilla se trabaja igual.
      cuantas.value = (await apiDiasDeCuadrilla.faltas({ desde, hasta, grupoDePagoId }).catch(() => [])).length;
    },
    { immediate: true },
  );

  return {
    texto: computed(() =>
      textoDeFaltasEnPlanilla(cuantas.value, config<string>(VARIABLE_DEL_SEPTIMO, 'proporcional') === 'se_pierde'),
    ),
    puedeClasificar: puede('planilla.novedades.crear'),
  };
}
