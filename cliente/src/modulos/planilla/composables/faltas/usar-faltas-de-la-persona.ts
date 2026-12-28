import { computed } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiNovedades, type Novedad } from '../../servicios/novedades.api';
import { faltasPorJustificar } from './justificacion-de-falta';
import { usarJustificacion } from './usar-justificacion';

/** Cuánto hacia atrás se miran las faltas en la ficha. */
const DIAS_HACIA_ATRAS = 180;

const desdeCuando = (hoy = new Date()) =>
  new Date(hoy.getTime() - DIAS_HACIA_ATRAS * 86_400_000).toISOString().slice(0, 10);

/** Las faltas sin justificar de una persona en los últimos seis meses, con su ventana para justificarlas. */
export function usarFaltasDeLaPersona(trabajadorId: string) {
  const carga = usarCarga<Novedad[]>(
    () => apiNovedades.listar({ trabajadorId, desde: desdeCuando() }),
    [],
    'No se pudieron cargar las faltas.',
  );
  return {
    faltas: computed(() => faltasPorJustificar(carga.datos.value)),
    justificacion: usarJustificacion(carga.cargar),
  };
}
