import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import type { ReciboDeCobro } from '../../servicios/tipos-de-cobros';
import { apiVentas } from '../../servicios/ventas.api';

/** Los recibos de pago que nacieron de una venta, con la empresa que los emite. */
export function usarRecibosDeLaVenta(ventaId: string) {
  const sesion = usarSesion();
  const { datos, cargando, fallo, cargar } = usarCarga<ReciboDeCobro[]>(
    () => apiVentas.recibos(ventaId),
    [],
    'No se pudieron traer los recibos.',
  );
  const empresa = computed(() =>
    sesion.empresa ? { nombre: sesion.empresa.nombre, nit: sesion.empresa.nit ?? null } : null,
  );
  return { recibos: datos, empresa, cargando, fallo, cargar, imprimir: () => window.print() };
}
