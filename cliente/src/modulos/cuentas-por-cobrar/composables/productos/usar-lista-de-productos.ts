import { computed, ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiProductos, type Producto } from '../../servicios/productos.api';
import { filtrarProductos, type FiltroDeProductos } from './opciones-de-producto';

/** Los productos de la empresa para la lista, con su filtro; cada uno lleva a su ficha. */
export function usarListaDeProductos() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiProductos.listar(), [] as Producto[], 'No se pudieron cargar los productos.');
  const filtro = ref<FiltroDeProductos>({ texto: '', tipo: null, soloActivos: false });
  const visibles = computed(() => filtrarProductos(registros.value, filtro.value));
  const hayFiltro = computed(() => !!filtro.value.texto.trim() || !!filtro.value.tipo || filtro.value.soloActivos);
  const limpiarFiltro = () => (filtro.value = { texto: '', tipo: null, soloActivos: false });

  const verPorVincular = () => (filtro.value = { texto: '', tipo: 'bien_sin_existencia', soloActivos: true });

  return {
    verPorVincular,
    registros,
    visibles,
    cargando,
    cargar,
    filtro,
    hayFiltro,
    limpiarFiltro,
    intercambio: usarIntercambio(apiProductos.intercambio, cargar),
  };
}
