import { onMounted, ref, type Ref } from 'vue';
import { usarAvisos } from '../almacenes/avisos';

/**
 * Trae los datos de una pantalla al abrirla y cada vez que se llama a `cargar`.
 * Si el servidor falla, avisa con su mensaje, deja los datos como estaban y pone `fallo` en verdadero para que la
 * pantalla no tome los datos iniciales por una respuesta vacía (vuelve a falso en la siguiente carga que sale bien).
 */
export function usarCarga<T>(obtener: () => Promise<T>, inicial: T, siFalla: string) {
  const avisos = usarAvisos();
  const datos = ref(inicial) as Ref<T>;
  const cargando = ref(true);
  const fallo = ref(false);

  async function cargar(): Promise<void> {
    cargando.value = true;
    fallo.value = false;
    try {
      datos.value = await obtener();
    } catch (error) {
      fallo.value = true;
      avisos.error(error instanceof Error ? error.message : siFalla);
    } finally {
      cargando.value = false;
    }
  }

  onMounted(cargar);
  return { datos, cargando, fallo, cargar };
}
