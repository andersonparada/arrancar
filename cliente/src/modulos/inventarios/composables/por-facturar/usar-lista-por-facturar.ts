import { computed, ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPorFacturar, type EntradaPorFacturar } from '../../servicios/por-facturar.api';
import { fechaDeHoy } from '../compartido/fechas';
import { filtrarEntradas, senalesDe } from './senales';

/** Las entradas sin factura, con sus señales; por omisión solo las que siguen pendientes. */
export function usarListaPorFacturar() {
  const { datos, cargando } = usarCarga<EntradaPorFacturar[]>(
    () => apiPorFacturar.listar(),
    [],
    'No se pudo cargar la lista.',
  );
  const busqueda = ref('');
  const soloPendientes = ref(true);
  const hoy = fechaDeHoy();
  const visibles = computed(() =>
    filtrarEntradas(datos.value, { texto: busqueda.value, soloPendientes: soloPendientes.value }).map((entrada) => ({
      entrada,
      senales: senalesDe(entrada, hoy),
    })),
  );
  return { cargando, busqueda, soloPendientes, visibles, hay: computed(() => datos.value.length > 0) };
}
