import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPagosEnCaja } from '../../servicios/pagos-en-caja.api';
import type { ReciboDeCobro } from '../../servicios/tipos-de-cobros';

/** Los recibos de un pago (uno o dos) para imprimirlos juntos, con la empresa que los emite. */
export function usarRecibosDelPago(cobroId: () => string) {
  const sesion = usarSesion();
  const { datos, cargando, fallo, cargar } = usarCarga<ReciboDeCobro[]>(
    () => apiPagosEnCaja.recibos(cobroId()),
    [],
    'No se pudieron traer los recibos.',
  );
  const empresa = computed(() =>
    sesion.empresa ? { nombre: sesion.empresa.nombre, nit: sesion.empresa.nit ?? null } : null,
  );
  return { recibos: datos, empresa, cargando, fallo, cargar, imprimir: () => window.print() };
}
