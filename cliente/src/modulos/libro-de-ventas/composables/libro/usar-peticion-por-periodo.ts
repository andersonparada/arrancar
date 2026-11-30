import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';

/** Pide algo del período; si llegan dos respuestas, solo vale la de la última petición. */
export function usarPeticionPorPeriodo<T>(obtener: (periodo: string) => Promise<T>, siFalla: string) {
  const avisos = usarAvisos();
  const datos = ref<T | null>(null);
  const cargando = ref(false);
  let ultima = 0;

  async function cargar(periodo: string): Promise<void> {
    const peticion = ++ultima;
    cargando.value = true;
    try {
      const respuesta = await obtener(periodo);
      if (peticion === ultima) datos.value = respuesta;
    } catch (error) {
      if (peticion !== ultima) return;
      datos.value = null;
      avisos.error(error instanceof Error ? error.message : siFalla);
    }
    if (peticion === ultima) cargando.value = false;
  }

  return { datos, cargando, cargar };
}
