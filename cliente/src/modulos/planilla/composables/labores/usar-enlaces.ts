import { ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiLabores } from '../../servicios/labores.api';
import type { EnlacesDeLabores } from '../../servicios/labores.tipos';

/** Los enlaces con las labores de Cultivos; sin Cultivos, o si no cargan, no se pregunta nada. */
export function usarEnlaces() {
  const conCultivos = usarSesion().moduloActivo('cultivos');
  const enlaces = ref<EnlacesDeLabores | null>(null);
  async function cargar(): Promise<void> {
    if (conCultivos) enlaces.value = await apiLabores.enlaces().catch(() => null);
  }
  return { enlaces, cargar };
}
