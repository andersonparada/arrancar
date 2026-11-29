import { ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiCuadre, type CuadreConLaSat } from '../../servicios/cuadre.api';
import { mesDe } from '../documentos/filtros-de-documentos';

const SI_FALLA = 'No se pudo cargar el cuadre.';

/** Pide el cuadre del mes y solo entrega la respuesta si sigue siendo la última petición. */
function crearCargador(periodo: Ref<string>, avisos: ReturnType<typeof usarAvisos>) {
  const cuadre = ref<CuadreConLaSat | null>(null);
  const cargando = ref(true);
  const fallo = ref(false);
  let ultimaPeticion = 0;

  async function cargar(): Promise<void> {
    const peticion = ++ultimaPeticion;
    const vigente = () => peticion === ultimaPeticion;
    cargando.value = true;
    fallo.value = false;
    try {
      const resultado = await apiCuadre.obtener(periodo.value);
      if (vigente()) cuadre.value = resultado;
    } catch (error) {
      if (!vigente()) return;
      fallo.value = true;
      avisos.error(error instanceof Error ? error.message : SI_FALLA);
    } finally {
      if (vigente()) cargando.value = false;
    }
  }
  return { cuadre, cargando, fallo, cargar };
}

/**
 * El cuadre del mes escogido. Al cambiar el mes se borra el resultado anterior (nunca se ve el cuadre de un mes bajo el
 * nombre de otro, ni siquiera si la petición falla) y se descarta la respuesta de un mes que ya no es el pedido.
 */
export function usarCuadre() {
  const periodo = ref(mesDe(new Date()));
  const { cuadre, cargando, fallo, cargar } = crearCargador(periodo, usarAvisos());
  watch(
    periodo,
    () => {
      cuadre.value = null;
      void cargar();
    },
    { immediate: true },
  );
  return { periodo, cuadre, cargando, fallo, recargar: cargar };
}
