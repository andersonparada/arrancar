import { computed, ref, watch, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiInventarios, type Inventario } from '../../servicios/inventarios.api';
import { cierreVacio, faltaConfirmarPendientes, mensajeDeCierre } from './edicion-de-inventario';
import { filtrarLineas, type VistaDeLineas } from './lineas-de-inventario';

/** La ventana de cierre: confirma los activos sin contar y cierra; el servidor devuelve lo que propone hacer. */
function usarCierre(inventario: Ref<Inventario | null>) {
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref(cierreVacio());

  function abrir(): void {
    errores.value = {};
    edicion.value = { ...cierreVacio(), abierta: true };
  }

  async function guardar(): Promise<void> {
    const actual = inventario.value;
    if (!actual) return;
    errores.value = faltaConfirmarPendientes(edicion.value, actual.conteo);
    if (Object.keys(errores.value).length) return;
    const salida: { cerrado?: Inventario } = {};
    const aceptado = await enviar(async () => {
      salida.cerrado = await apiInventarios.cerrar(actual.id, edicion.value.confirmarPendientes);
    });
    if (!aceptado || !salida.cerrado) return;
    edicion.value.abierta = false;
    inventario.value = salida.cerrado;
    usarAvisos().exito(mensajeDeCierre(salida.cerrado.propuestas.length));
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** La ventana de motivo para anular un inventario en curso; al terminar vuelve a la lista. */
function usarAnulacion(id: string) {
  const router = useRouter();
  const { enviando, errores, enviar } = usarFormulario();
  const abierta = ref(false);
  const motivo = ref('');

  function abrir(): void {
    motivo.value = '';
    errores.value = {};
    abierta.value = true;
  }

  async function confirmar(): Promise<void> {
    if (!(await enviar(() => apiInventarios.anular(id, motivo.value.trim())))) return;
    abierta.value = false;
    usarAvisos().exito('Inventario anulado.');
    await router.push({ name: 'activos-fijos.inventarios' });
  }

  return { abierta, motivo, enviando, errores, abrir, confirmar, cerrar: () => (abierta.value = false) };
}

/** Las líneas de la pantalla: la vista elegida y lo escrito en la búsqueda. */
function usarLineasDeLaPantalla(inventario: Ref<Inventario | null>) {
  const vista = ref<VistaDeLineas>('pendientes');
  const busqueda = ref('');
  // Un inventario ya cerrado no tiene «pendientes»: se abre mostrando todo.
  watch(
    () => inventario.value?.estado,
    (estado) => estado && estado !== 'en_curso' && (vista.value = 'todas'),
  );
  const lineas = computed(() => filtrarLineas(inventario.value?.lineas ?? [], vista.value, busqueda.value));
  return { vista, busqueda, lineas };
}

/** Un inventario: sus líneas con la vista y la búsqueda, el cierre y la anulación. */
export function usarInventario(inventarioId: string) {
  const {
    datos: inventario,
    cargando,
    cargar,
  } = usarCarga(
    () => apiInventarios.obtener(inventarioId),
    null as Inventario | null,
    'No se pudo cargar el inventario.',
  );

  return {
    inventario,
    cargando,
    recargar: cargar,
    ...usarLineasDeLaPantalla(inventario),
    cierre: usarCierre(inventario),
    anulacion: usarAnulacion(inventarioId),
    enCurso: computed(() => inventario.value?.estado === 'en_curso'),
  };
}
