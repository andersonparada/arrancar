import { computed, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConteos, type Conteo, type EstadoDeConteo, type FiltrosDeConteos } from '../../servicios/conteos.api';
import { filtrosSinVacios, opcionesDeFiltro } from '../compartido/opciones-de-filtro';
import { usarBodegasYCategoriasDeFiltro } from '../compartido/usar-bodegas-y-categorias';
import { aDatosDeConteo, conteoVacio, faltaLaBodega } from './edicion-de-conteo';

export interface FiltrosDeLaListaDeConteos {
  estado: EstadoDeConteo | null;
  bodegaId: string | null;
}

const SIN_FILTROS: FiltrosDeLaListaDeConteos = { estado: null, bodegaId: null };

/** Las bodegas activas por nombre, para elegir la que se va a contar. */
const opcionesDeBodegasActivas = (referencias: ReturnType<typeof usarBodegasYCategoriasDeFiltro>) =>
  computed(() =>
    opcionesDeFiltro(
      referencias.bodegas.value.filter((bodega) => bodega.activo),
      'Elija la bodega',
    ),
  );

/** La ventana de «Abrir inventario físico»: pide bodega (y categoría, si es parcial) y lleva a la pantalla de conteo. */
function usarAperturaDeConteo(referencias: ReturnType<typeof usarBodegasYCategoriasDeFiltro>) {
  const router = useRouter();
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref(conteoVacio());
  const opcionesDeBodegas = opcionesDeBodegasActivas(referencias);

  function abrir(): void {
    errores.value = {};
    edicion.value = { ...conteoVacio(), abierta: true };
  }

  async function guardar(): Promise<void> {
    errores.value = faltaLaBodega(edicion.value);
    if (Object.keys(errores.value).length) return;
    let abierto: Conteo | null = null;
    const aceptado = await enviar(async () => {
      abierto = await apiConteos.abrir(aDatosDeConteo(edicion.value));
    });
    if (!aceptado || !abierto) return;
    edicion.value.abierta = false;
    avisos.exito('Inventario físico abierto. Ya puede empezar a contar.');
    await router.push({ name: 'inventarios.conteos.conteo', params: { conteoId: (abierto as Conteo).id } });
  }

  return { edicion, enviando, errores, abrir, guardar, opcionesDeBodegas };
}

/** Los inventarios físicos con sus filtros, y la ventana para abrir uno nuevo. */
export function usarListaDeConteos() {
  const filtros = reactive<FiltrosDeLaListaDeConteos>({ ...SIN_FILTROS });
  const { datos, cargando, cargar } = usarCarga(
    () => apiConteos.listar(filtrosSinVacios(filtros) as FiltrosDeConteos),
    [] as Conteo[],
    'No se pudieron cargar los inventarios físicos.',
  );
  watch(filtros, cargar);
  const referencias = usarBodegasYCategoriasDeFiltro();

  return {
    filtros,
    conteos: datos,
    cargando,
    referencias,
    apertura: usarAperturaDeConteo(referencias),
    hayFiltros: computed(() => Object.values(filtros).some((valor) => valor)),
    limpiar: () => Object.assign(filtros, SIN_FILTROS),
  };
}
