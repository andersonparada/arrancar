import { computed, ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPagos, type ListaDeComprasPagadas } from '../../servicios/pagos.api';
import { usarDescargas } from '../libro/usar-salidas-del-libro';
import {
  consultaDeComprasPagadas,
  filtrosIniciales,
  lineasDeImpresion,
  opcionesDeUsuario,
} from './datos-de-compras-pagadas';

const VACIA: ListaDeComprasPagadas = { filas: [], total: '0.00', usuarios: [] };

/** La lista de control: trae al abrir y cada vez que cambia un filtro. */
export function usarComprasPagadas() {
  const filtros = ref(filtrosIniciales(new Date()));
  const consulta = () => consultaDeComprasPagadas(filtros.value);
  const { datos, cargando, fallo, cargar } = usarCarga(
    () => apiPagos.listar(consulta()),
    VACIA,
    'No se pudo traer la lista de compras pagadas.',
  );
  watch(filtros, cargar, { deep: true });
  const { descargando, descargar } = usarDescargas();

  return {
    ...{ filtros, datos, cargando, fallo, cargar, descargando },
    usuarios: computed(() => opcionesDeUsuario(datos.value.usuarios)),
    lineas: computed(() => {
      const usuario = datos.value.usuarios.find(({ id }) => id === filtros.value.usuarioId);
      return lineasDeImpresion(filtros.value, usuario?.nombre ?? null);
    }),
    exportar: () => descargar(() => apiPagos.exportar(consulta())),
  };
}
