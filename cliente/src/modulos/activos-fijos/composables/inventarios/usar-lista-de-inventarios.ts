import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiInventarios,
  type EstadoDeInventario,
  type Inventario,
  type InventarioResumen,
} from '../../servicios/inventarios.api';
import { datosDeInventario, erroresDeApertura, inventarioVacio } from './edicion-de-inventario';
import { usarLocalidadesDeInventario } from './usar-localidades-de-inventario';

/** La ventana de «Abrir inventario»: pide dónde y quiénes cuentan, y lleva a la pantalla de conteo. */
function usarApertura() {
  const router = useRouter();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref(inventarioVacio());

  function abrir(): void {
    errores.value = {};
    edicion.value = { ...inventarioVacio(), abierta: true };
  }

  async function guardar(): Promise<void> {
    errores.value = erroresDeApertura(edicion.value);
    if (Object.keys(errores.value).length) return;
    const salida: { abierto?: Inventario } = {};
    const aceptado = await enviar(async () => {
      salida.abierto = await apiInventarios.abrir(datosDeInventario(edicion.value));
    });
    if (!aceptado || !salida.abierto) return;
    edicion.value.abierta = false;
    usarAvisos().exito('Inventario abierto. Ya puede empezar a contar.');
    await router.push({ name: 'activos-fijos.inventarios.inventario', params: { inventarioId: salida.abierto.id } });
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Los inventarios físicos con su filtro de estado y la ventana para abrir uno nuevo. */
export function usarListaDeInventarios() {
  const estado = ref<EstadoDeInventario | null>(null);
  const { datos, cargando, cargar } = usarCarga(
    () => apiInventarios.listar(estado.value),
    [] as InventarioResumen[],
    'No se pudieron cargar los inventarios.',
  );
  watch(estado, cargar);
  return { estado, inventarios: datos, cargando, apertura: usarApertura(), localidades: usarLocalidadesDeInventario() };
}
