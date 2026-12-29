import { computed } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiReportesDeCartera } from '../../servicios/reportes-de-cartera.api';

/** Los clientes para filtrar, por nombre y también los inactivos: pueden tener compensaciones. */
export function usarClientesDelFiltro() {
  const carga = usarCarga(() => apiReportesDeCartera.clientes(), [], 'No se pudo cargar la lista de clientes.');
  return computed(() => [
    { valor: null as string | null, texto: 'Todas las personas' },
    ...carga.datos.value
      .map(({ id, nombre }) => ({ valor: id as string | null, texto: nombre }))
      .sort((a, b) => a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' })),
  ]);
}
