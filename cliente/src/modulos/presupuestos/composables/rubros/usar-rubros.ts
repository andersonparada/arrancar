import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiRubros, type Rubro } from '../../servicios/rubros.api';
import { usarVentanaDeRubro } from './usar-ventana-de-rubro';

const SIN_REGISTROS: Rubro[] = [];

/** Los rubros de la empresa: listarlos, registrarlos y editarlos en una ventana. */
export function usarRubros() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiRubros.listar(), SIN_REGISTROS, 'No se pudieron cargar los rubros.');
  const ventana = usarVentanaDeRubro(cargar);
  const intercambio = usarIntercambio(apiRubros.intercambio, cargar);

  return { registros, cargando, intercambio, ...ventana };
}
