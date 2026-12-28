import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiNovedades, type Novedad } from '../../servicios/novedades.api';
import { apiVacaciones, type PasoParaAnular } from '../../servicios/vacaciones.api';
import { gocesDeLaLista, type GoceDeLaLista } from './goces-de-la-persona';
import { usarGoceDeVacaciones } from './usar-goce-de-vacaciones';

type Avisos = ReturnType<typeof usarAvisos>;

/** Pregunta diciendo qué pasa, anula y vuelve a traer la lista. */
async function confirmarYAnular(avisos: Avisos, goce: GoceDeLaLista, recargar: () => Promise<void>): Promise<void> {
  const aceptado = await avisos.confirmar({
    titulo: 'Anular las vacaciones',
    mensaje: `Se anulan las vacaciones del ${goce.fechas}: los días vuelven a estar pendientes. Si ya hay una constancia firmada, deja de valer.`,
    textoConfirmar: 'Anular',
    peligroso: true,
  });
  if (!aceptado) return;
  await apiNovedades.anular(goce.id);
  avisos.exito('Vacaciones anuladas.');
  await recargar();
}

/** Antes de preguntar, el servidor dice si algo las usa: entonces se muestran los pasos en vez de fallar. */
function usarAnulacionDeGoce(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const bloqueo = ref<{ fechas: string; pasos: PasoParaAnular[] } | null>(null);

  async function anular(goce: GoceDeLaLista): Promise<void> {
    try {
      const { pasos } = await apiVacaciones.pasosParaAnular(goce.id);
      if (pasos.length) bloqueo.value = { fechas: goce.fechas, pasos };
      else await confirmarYAnular(avisos, goce, recargar);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron anular.');
    }
  }

  return { anular, bloqueo, cerrarBloqueo: () => void (bloqueo.value = null) };
}

/** Las vacaciones de una persona en su ficha: la lista, registrar, anular e imprimir la constancia. */
export function usarVacacionesDeLaPersona(trabajadorId: string) {
  const carga = usarCarga<Novedad[]>(
    () => apiNovedades.listar({ trabajadorId }),
    [],
    'No se pudieron cargar las vacaciones.',
  );
  return {
    goces: computed(() => gocesDeLaLista(carga.datos.value)),
    cargando: carga.cargando,
    ventana: usarGoceDeVacaciones(carga.cargar),
    ...usarAnulacionDeGoce(carga.cargar),
  };
}
