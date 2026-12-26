import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import { ref, watch, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';
import { apiPlanillas } from '../../servicios/planillas.api';
import {
  conElNuevoFin,
  conLaSugerencia,
  datosDePlanillaNueva,
  planillaNuevaCerrada,
  problemasDePlanillaNueva,
  type EdicionDePlanillaNueva,
} from './edicion-de-planilla';
import { usarAccionConVentana } from './usar-accion-con-ventana';

/** Al elegir el grupo trae del servidor el período que sigue; si falla, la persona escribe las fechas. */
function usarSugerenciaDelPeriodo(edicion: Ref<EdicionDePlanillaNueva>) {
  const sugiriendo = ref(false);

  async function sugerir(grupoId: string): Promise<void> {
    sugiriendo.value = true;
    try {
      const sugerencia = await apiPlanillas.sugerir(grupoId);
      if (edicion.value.grupoDePagoId === grupoId) edicion.value = conLaSugerencia(edicion.value, sugerencia);
    } catch {
      // Sin sugerencia se escriben las fechas; el servidor revisa que sean un período completo del grupo.
    } finally {
      sugiriendo.value = false;
    }
  }

  watch(
    () => edicion.value.grupoDePagoId,
    (grupoId) => {
      if (grupoId && edicion.value.abierta) void sugerir(grupoId);
    },
  );
  return sugiriendo;
}

/** La ventana de «Nueva planilla»: grupo, período y fechas, con el período que sigue ya escrito. */
export function usarPlanillaNueva(grupos: () => GrupoDePago[]) {
  const router = useRouter();
  const accion = usarAccionConVentana({
    cerrada: planillaNuevaCerrada,
    validar: problemasDePlanillaNueva,
    enviar: (edicion) => apiPlanillas.crear(datosDePlanillaNueva(edicion)),
    exito: (planilla) => `Planilla ${numeroConAnio(planilla.numero, planilla.anio)} creada.`,
    alTerminar: (planilla) =>
      void router.push({ name: 'planilla.planillas.ficha', params: { planillaId: planilla.id } }),
  });
  const sugiriendo = usarSugerenciaDelPeriodo(accion.edicion);
  watch(
    () => accion.edicion.value.hasta,
    (_, finAnterior) => (accion.edicion.value = conElNuevoFin(accion.edicion.value, finAnterior)),
  );

  /** Con un solo grupo activo no hay nada que elegir: queda puesto. */
  function abrir(): void {
    const unico = grupos().length === 1 ? (grupos()[0]?.id ?? null) : null;
    accion.abrir({ ...planillaNuevaCerrada(), abierta: true, grupoDePagoId: unico });
  }

  return { ...accion, abrir, sugiriendo };
}
