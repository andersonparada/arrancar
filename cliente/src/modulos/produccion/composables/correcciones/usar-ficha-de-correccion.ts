import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarSubidaDeDocumento } from '@/modulos/core/composables/usar-subida-de-documento';
import { apiCorrecciones, type Correccion } from '../../servicios/correcciones.api';
import { usarDecisionDeCorreccion } from './usar-decision-de-correccion';

/** La ficha de una corrección: verla, decidirla, retirarla y adjuntar su boleta. */
export function usarFichaDeCorreccion(correccionId: string) {
  const obtener = () => apiCorrecciones.obtener(correccionId);
  const { datos: registro, cargando, cargar } = usarCarga<Correccion | null>(obtener, null, 'No se pudo traer.');
  const sesion = usarSesion();
  const esMia = computed(() => registro.value?.pedidaPor === sesion.usuario?.id);
  const decision = usarDecisionDeCorreccion(registro, cargar);
  const subida = usarSubidaDeDocumento(
    (id, archivo) => apiCorrecciones.subirBoleta(id, archivo),
    cargar,
    'Boleta guardada.',
  );
  return { registro, cargando, esMia, ...decision, subiendo: subida.enCurso, subirBoleta: subida.subir };
}
