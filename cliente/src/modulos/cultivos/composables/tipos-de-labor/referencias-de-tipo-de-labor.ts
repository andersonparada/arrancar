import { computed } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import { apiRubros, type Rubro } from '../../servicios/rubros.api';

const porNombre = <T extends { nombre: string }>(registros: T[]): T[] =>
  [...registros].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

/** Lo que se puede elegir en los selectores de la ventana del tipo de labor. */
export function usarReferenciasDeTipoDeLabor() {
  const { datos: rubros } = usarCarga(() => apiRubros.listar(), [] as Rubro[], 'No se pudieron cargar los rubros.');
  return computed(() => ({
    rubroId: opcionesDeRegistros(porNombre(rubros.value), (rubro) => String(rubro.nombre), true),
  }));
}
