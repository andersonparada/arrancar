import { computed, ref, watch, type Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiGruposDePago } from '../../servicios/grupos-de-pago.api';
import { apiPlanillas } from '../../servicios/planillas.api';
import { apiReporteDePlanilla, type ReporteDePlanilla } from '../../servicios/reporte-de-planilla.api';
import { etiquetaDePlanilla, ordenarPlanillas, planillaDeLaDireccion } from './edicion-de-reporte-de-planilla';

/** Los grupos solo dan el nombre al selector: si el usuario no los puede ver, las planillas salen sin él. */
const nombresDeGrupos = async (): Promise<Map<string, string>> =>
  new Map((await apiGruposDePago.listar().catch(() => [])).map((g) => [g.id, g.nombre]));

/** El reporte de la planilla elegida; si se cambia de planilla mientras llega, se descarta la respuesta vieja. */
function usarReporteElegido(planillaId: Ref<string | undefined>) {
  const reporte = ref<ReporteDePlanilla | null>(null);
  const cargando = ref(false);
  const error = ref('');

  async function cargar(id: string | undefined): Promise<void> {
    reporte.value = null;
    error.value = '';
    if (!id) return;
    cargando.value = true;
    try {
      const traido = await apiReporteDePlanilla.reporte(id);
      if (id === planillaId.value) reporte.value = traido;
    } catch (fallo) {
      error.value = fallo instanceof Error ? fallo.message : 'No se pudo armar el reporte.';
    } finally {
      cargando.value = false;
    }
  }

  watch(planillaId, cargar);
  return { reporte, cargando, error };
}

/** Las planillas de la empresa, de la más reciente a la más antigua, como opciones del selector. */
function usarPlanillasParaElegir() {
  const planillas = usarCarga(
    async () => ordenarPlanillas(await apiPlanillas.listar()),
    [],
    'No se pudieron cargar las planillas.',
  );
  const grupos = usarCarga(nombresDeGrupos, new Map<string, string>(), 'No se pudieron cargar los grupos.');
  const opciones = computed(() =>
    planillas.datos.value.map((p) => ({
      valor: p.id,
      texto: etiquetaDePlanilla(p, grupos.datos.value.get(p.grupoDePagoId), formatearFecha),
    })),
  );
  return { planillas: planillas.datos, cargando: planillas.cargando, opciones };
}

/** La planilla elegida (se guarda en la dirección, para volver o compartirla) y su reporte. */
export function usarReporteDePlanilla() {
  const ruta = useRoute();
  const router = useRouter();
  const lista = usarPlanillasParaElegir();
  const planillaId = ref<string | undefined>();
  const elegido = usarReporteElegido(planillaId);
  const planilla = computed(() => lista.planillas.value.find((p) => p.id === planillaId.value));

  watch(lista.planillas, (planillas) => {
    planillaId.value ??= planillaDeLaDireccion(ruta.query.planilla, planillas) ?? planillas[0]?.id;
  });
  watch(planillaId, (id) => void router.replace({ query: { ...ruta.query, planilla: id } }));

  return {
    opciones: lista.opciones,
    planillaId,
    planilla,
    reporte: elegido.reporte,
    cargandoLista: lista.cargando,
    cargandoReporte: elegido.cargando,
    errorDelReporte: elegido.error,
  };
}
