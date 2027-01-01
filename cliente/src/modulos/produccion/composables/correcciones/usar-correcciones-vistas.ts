import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCorrecciones, type Correccion } from '../../servicios/correcciones.api';

/**
 * Las correcciones de un lote, o de todos si no se dice cuál, para quien puede verlas: a los demás no se les pide nada al
 * servidor. Quien llama las vuelve a traer con `cargar`.
 */
export function usarCorreccionesVistas(ordenId?: string) {
  const puedeVer = usarSesion().puede('produccion.correcciones-de-peso.ver');
  const obtener = () =>
    puedeVer ? apiCorrecciones.listar(ordenId ? { ordenId } : {}) : Promise.resolve<Correccion[]>([]);
  const { datos: correcciones, cargar } = usarCarga<Correccion[]>(
    obtener,
    [],
    'No se pudieron traer las correcciones.',
  );
  const pendientes = computed(() => correcciones.value.filter((c) => c.estado === 'pedida'));
  return { correcciones, pendientes, cargar };
}
