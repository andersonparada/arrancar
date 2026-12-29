import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPresupuestos, type Presupuesto } from '../../servicios/presupuestos.api';

/** Los presupuestos de la empresa para la lista; cada uno lleva a su ficha. */
export function usarListaDePresupuestos() {
  const { datos: registros, cargando } = usarCarga(
    () => apiPresupuestos.listar(),
    [] as Presupuesto[],
    'No se pudieron cargar los presupuestos.',
  );
  return { registros, cargando };
}
