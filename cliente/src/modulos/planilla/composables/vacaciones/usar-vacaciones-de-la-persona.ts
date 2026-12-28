import { computed } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiNovedades, type Novedad } from '../../servicios/novedades.api';
import { gocesDeLaLista, type GoceDeLaLista } from './goces-de-la-persona';
import { usarGoceDeVacaciones } from './usar-goce-de-vacaciones';

/** Confirma diciendo qué pasa, anula y vuelve a traer la lista. */
function usarAnulacionDeGoce(recargar: () => Promise<void>) {
  const avisos = usarAvisos();

  return async function anular(goce: GoceDeLaLista): Promise<void> {
    const aceptado = await avisos.confirmar({
      titulo: 'Anular las vacaciones',
      mensaje: `Se anulan las vacaciones del ${goce.fechas}: los días vuelven a estar pendientes. Si ya hay una constancia firmada, deja de valer.`,
      textoConfirmar: 'Anular',
      peligroso: true,
    });
    if (!aceptado) return;
    try {
      await apiNovedades.anular(goce.id);
      avisos.exito('Vacaciones anuladas.');
      await recargar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron anular.');
    }
  };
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
    anular: usarAnulacionDeGoce(carga.cargar),
  };
}
