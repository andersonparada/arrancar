import { computed, ref, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { usarPapelImpreso } from '@/modulos/core/composables/usar-papel-impreso';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiActivos, type Activo } from '../../servicios/activos.api';
import {
  FORMATOS_DE_ETIQUETAS,
  armarEtiquetas,
  idsDeLaDireccion,
  reglaDePagina,
  type FormatoDeEtiquetas,
} from './armado-de-etiquetas';

/** Los activos elegidos (de entrada, los de `?ids=` de la dirección) y la búsqueda que filtra la lista. */
function usarEleccion(activos: Ref<Activo[]>) {
  const elegidos = ref(new Set<string>(idsDeLaDireccion(useRoute().query.ids)));
  const texto = ref('');
  const visibles = computed(() => {
    const buscado = texto.value.trim().toLowerCase();
    return activos.value.filter((a) => !buscado || `${a.codigo} ${a.descripcion}`.toLowerCase().includes(buscado));
  });

  function alternar(id: string): void {
    const nuevo = new Set(elegidos.value);
    if (!nuevo.delete(id)) nuevo.add(id);
    elegidos.value = nuevo;
  }
  function elegirVisibles(): void {
    elegidos.value = new Set([...elegidos.value, ...visibles.value.map((a) => a.id)]);
  }
  function quitarTodos(): void {
    elegidos.value = new Set();
  }
  return { elegidos, texto, visibles, alternar, elegirVisibles, quitarTodos };
}

/** Elegir activos (o venir con ellos desde la ficha), el formato de papel y la vista previa para imprimir. */
export function usarEtiquetas() {
  const { datos: activos, cargando } = usarCarga(
    () => apiActivos.listar(),
    [] as Activo[],
    'No se pudieron cargar los activos.',
  );
  const eleccion = usarEleccion(activos);
  const formato = ref<FormatoDeEtiquetas['clave']>('carta-30');
  const formatoActual = computed(() => FORMATOS_DE_ETIQUETAS.find((f) => f.clave === formato.value)!);
  usarPapelImpreso(() => reglaDePagina(formatoActual.value));
  const etiquetas = computed(() => armarEtiquetas(activos.value, eleccion.elegidos.value, window.location.origin));

  return {
    ...eleccion,
    cargando,
    formato,
    formatoActual,
    etiquetas,
    imprimir: () => window.print(),
  };
}
