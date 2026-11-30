import { computed, ref, watch, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConteos, type Conteo } from '../../servicios/conteos.api';
import { usarVentanaDeMotivo } from '../compartido/usar-ventana-de-motivo';
import { mensajeDeCierre } from './detalles-de-conteo';
import { aDatosDeCierre, cierreVacio, faltaConfirmarPendientes } from './edicion-de-conteo';
import { filtrarLineas, type VistaDeLineas } from './lineas-de-conteo';

/** La ventana de cierre: confirma los artículos sin contar y cierra; el servidor decide si hay ajuste. */
function usarCierreDeConteo(conteo: Ref<Conteo | null>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref(cierreVacio());

  function abrir(): void {
    errores.value = {};
    edicion.value = { ...cierreVacio(conteo.value?.participantes), abierta: true };
  }

  async function guardar(): Promise<void> {
    if (!conteo.value) return;
    errores.value = faltaConfirmarPendientes(edicion.value, conteo.value.resumen);
    if (Object.keys(errores.value).length) return;
    let cerrado: Conteo | null = null;
    const aceptado = await enviar(async () => {
      cerrado = await apiConteos.cerrar(conteo.value!.id, aDatosDeCierre(edicion.value));
    });
    if (!aceptado || !cerrado) return;
    edicion.value.abierta = false;
    avisos.exito(mensajeDeCierre(cerrado as Conteo));
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Las líneas de la pantalla: la vista elegida y lo escrito en la búsqueda. */
function usarLineasDeLaPantalla(conteo: Ref<Conteo | null>) {
  const vista = ref<VistaDeLineas>('pendientes');
  const busqueda = ref('');
  // Un conteo ya cerrado no tiene «pendientes»: se abre mostrando todo.
  watch(
    () => conteo.value?.estado,
    (estado) => estado && estado !== 'en_curso' && (vista.value = 'todas'),
  );
  const lineas = computed(() => filtrarLineas(conteo.value?.lineas ?? [], vista.value, busqueda.value));
  return { vista, busqueda, lineas };
}

/** Un conteo: sus líneas con la vista y la búsqueda, el cierre y la anulación. */
export function usarConteo(conteoId: string) {
  const avisos = usarAvisos();
  const router = useRouter();
  const {
    datos: conteo,
    cargando,
    cargar,
  } = usarCarga(() => apiConteos.obtener(conteoId), null as Conteo | null, 'No se pudo cargar el inventario físico.');
  const anulacion = usarVentanaDeMotivo(
    (motivo) => apiConteos.anular(conteoId, motivo),
    async () => {
      avisos.exito('Inventario físico anulado.');
      await router.push({ name: 'inventarios.conteos' });
    },
  );

  return {
    conteo,
    cargando,
    ...usarLineasDeLaPantalla(conteo),
    anulacion,
    cierre: usarCierreDeConteo(conteo, cargar),
    enCurso: computed(() => conteo.value?.estado === 'en_curso'),
  };
}
