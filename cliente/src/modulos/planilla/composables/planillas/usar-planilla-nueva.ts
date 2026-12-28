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
import { finDelPeriodo } from './fin-del-periodo';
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
    () => `${edicion.value.tipo}|${edicion.value.grupoDePagoId}`,
    () => {
      const { grupoDePagoId, abierta, tipo } = edicion.value;
      if (grupoDePagoId && abierta && tipo === 'ordinaria') void sugerir(grupoDePagoId);
    },
  );
  return sugiriendo;
}

/** Al cambiar «Del», «Al» se corre al fin de ese período; y la fecha de pago y el mes del IGSS siguen al fin. */
function usarFechasDelPeriodo(edicion: Ref<EdicionDePlanillaNueva>, grupos: () => GrupoDePago[]): void {
  watch(
    () => edicion.value.desde,
    (desde) => {
      const grupo = grupos().find((g) => g.id === edicion.value.grupoDePagoId);
      if (edicion.value.tipo === 'vacaciones') return;
      if (grupo && desde) edicion.value = { ...edicion.value, hasta: finDelPeriodo(grupo, desde) };
    },
  );
  watch(
    () => edicion.value.hasta,
    (_, finAnterior) => {
      if (edicion.value.tipo === 'ordinaria') edicion.value = conElNuevoFin(edicion.value, finAnterior);
    },
  );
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
  usarFechasDelPeriodo(accion.edicion, grupos);

  /** Con un solo grupo activo no hay nada que elegir: queda puesto. */
  function abrir(): void {
    const unico = grupos().length === 1 ? (grupos()[0]?.id ?? null) : null;
    accion.abrir({ ...planillaNuevaCerrada(), abierta: true, grupoDePagoId: unico });
  }

  return { ...accion, abrir, sugiriendo };
}
