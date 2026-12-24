import { computed } from 'vue';
import { usarVentanaDePrecio } from '../labores/usar-ventana-de-precio';
import { delPeriodo, enOrden } from './textos-de-pendientes';
import { usarAtencion } from './usar-atencion';
import { usarPendientes } from './usar-pendientes';

/** Los pendientes del período de una planilla, con sus ventanas; `alCambiar` vuelve a traer la planilla. */
export function usarPendientesDeLaPlanilla(periodo: () => { desde: string; hasta: string }, alCambiar: () => unknown) {
  const pendientes = usarPendientes();
  const recargar = async () => {
    await pendientes.cargar();
    await alCambiar();
  };
  const delMio = computed(() => delPeriodo(pendientes.datos.value, periodo()));

  return {
    precios: computed(() => pendientes.textosDePrecios.value(delMio.value.precios)),
    porAtender: computed(() => enOrden(delMio.value.porAtender)),
    atencion: usarAtencion(recargar),
    precio: usarVentanaDePrecio(recargar),
  };
}
