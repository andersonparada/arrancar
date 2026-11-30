import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCobros } from '../../servicios/cobros.api';
import type { CobroConDetalle, ReciboDeCobro } from '../../servicios/tipos-de-cobros';

/** La ficha de un cobro con lo que cubrió. `fallo` distingue «no se pudo traer» de «no existe». */
export function usarFichaDeCobro(id: () => string) {
  const sesion = usarSesion();
  const { datos, cargando, fallo, cargar } = usarCarga<CobroConDetalle | null>(
    () => apiCobros.obtener(id()),
    null,
    'No se pudo traer el cobro.',
  );
  return {
    cobro: datos,
    cargando,
    fallo,
    cargar,
    puedeVerElRecibo: computed(() => sesion.puede('cuentas-por-cobrar.cobros.ver')),
  };
}

/** El recibo para imprimir y el nombre y NIT de la empresa que lo emite (de la sesión). */
export function usarReciboDeCobro(id: () => string) {
  const sesion = usarSesion();
  const { datos, cargando, fallo, cargar } = usarCarga<ReciboDeCobro | null>(
    () => apiCobros.recibo(id()),
    null,
    'No se pudo traer el recibo.',
  );
  const empresa = computed(() =>
    sesion.empresa ? { nombre: sesion.empresa.nombre, nit: sesion.empresa.nit ?? null } : null,
  );
  return { recibo: datos, empresa, cargando, fallo, cargar, imprimir: () => window.print() };
}
