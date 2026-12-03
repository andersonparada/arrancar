import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiCajas, type Caja } from '../../servicios/cajas.api';

/** Las cajas de la empresa para la lista; cada una lleva a su ficha. */
export function usarListaDeCajas() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiCajas.listar(), [] as Caja[], 'No se pudieron cargar las cajas.');
  return { registros, cargando, intercambio: usarIntercambio(apiCajas.intercambio, cargar) };
}
