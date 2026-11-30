import { computed, onMounted, reactive, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiRetenciones, type RetencionRecibida } from '../../servicios/retenciones.api';
import {
  alternarId,
  consultaDeRetenciones,
  delMismoGrupo,
  depurarSeleccion,
  filtrosDeRetencionesIniciales,
  marcadasDe,
  motivoDeNoMarcar,
  totalDeLaSeleccion,
} from './datos-de-retenciones';

/** Cuántas tarjetas se pintan de una vez; el resto se pide con «Mostrar más». */
export const RETENCIONES_POR_TANDA = 50;

/** Pide la lista; si llegan dos respuestas, solo vale la de la última petición. */
function usarPeticion(filtros: ReturnType<typeof filtrosDeRetencionesIniciales>) {
  const avisos = usarAvisos();
  const retenciones = ref<RetencionRecibida[]>([]);
  const cargando = ref(true);
  let ultima = 0;

  async function cargar(): Promise<void> {
    const peticion = ++ultima;
    cargando.value = true;
    try {
      const lista = await apiRetenciones.listar(consultaDeRetenciones(filtros));
      if (peticion === ultima) retenciones.value = lista;
    } catch (error) {
      if (peticion !== ultima) return;
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar las retenciones.');
    }
    if (peticion === ultima) cargando.value = false;
  }

  return { retenciones, cargando, cargar };
}

/** Las marcadas para una constancia: del mismo cliente e impuesto que la primera. */
function usarSeleccion(retenciones: Ref<RetencionRecibida[]>) {
  const ids = ref<string[]>([]);
  const marcadas = computed(() => marcadasDe(ids.value, retenciones.value));
  watch(retenciones, (lista) => (ids.value = depurarSeleccion(ids.value, lista)));

  return {
    ids,
    marcadas,
    total: computed(() => totalDeLaSeleccion(marcadas.value)),
    /** Por qué no se puede marcar (con lo ya marcado), o `null`. */
    motivoDeNoMarcar: (candidata: RetencionRecibida) => motivoDeNoMarcar(candidata, marcadas.value),
    alternar: (retencion: RetencionRecibida) => {
      if (!motivoDeNoMarcar(retencion, marcadas.value)) ids.value = alternarId(ids.value, retencion.id);
    },
    marcarDelMismoGrupo: (modelo: RetencionRecibida) =>
      (ids.value = delMismoGrupo(modelo, retenciones.value).map((r) => r.id)),
    limpiar: () => (ids.value = []),
  };
}

/** La lista de retenciones: filtros, recarga al cambiarlos, selección para constancias y «Mostrar más». */
export function usarListaDeRetenciones() {
  const filtros = reactive(filtrosDeRetencionesIniciales());
  const { retenciones, cargando, cargar } = usarPeticion(filtros);
  const visibles = ref(RETENCIONES_POR_TANDA);

  watch(filtros, () => {
    visibles.value = RETENCIONES_POR_TANDA;
    void cargar();
  });
  onMounted(cargar);

  return {
    filtros,
    retenciones,
    mostradas: computed(() => retenciones.value.slice(0, visibles.value)),
    hayMas: computed(() => retenciones.value.length > visibles.value),
    mostrarMas: () => (visibles.value += RETENCIONES_POR_TANDA),
    cargando,
    recargar: cargar,
    seleccion: usarSeleccion(retenciones),
    quitarFiltros: () => Object.assign(filtros, filtrosDeRetencionesIniciales()),
  };
}
