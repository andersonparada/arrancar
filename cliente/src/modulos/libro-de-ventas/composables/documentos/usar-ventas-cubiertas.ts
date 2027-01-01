import { computed, ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { FichaDeDocumento } from '../../servicios/documentos.api';
import { apiLigas, type VentaCubierta } from '../../servicios/ligas.api';

/** Faltan ventas por mostrar si las que se ven no suman la factura (de otra caja, o sin permiso). */
export function faltanVentas(ventas: readonly VentaCubierta[], totalDeLaFactura: string): boolean {
  const suma = ventas.reduce((total, venta) => total + (aCentavos(venta.total) ?? 0), 0);
  return suma !== aCentavos(totalDeLaFactura);
}

/** «Ventas que cubre»: solo de una factura ligada y vigente, y con Ventas y cobros encendido. */
export function usarVentasCubiertas(ficha: () => FichaDeDocumento | null) {
  const sesion = usarSesion();
  const ventas = ref<VentaCubierta[]>([]);
  const visible = computed(
    () => !!ficha()?.ligaVentas && ficha()?.estado === 'vigente' && sesion.moduloActivo('cuentas-por-cobrar'),
  );
  watch(
    () => (visible.value ? ficha()!.id : null),
    async (id) => {
      ventas.value = [];
      if (!id || !sesion.puede('cuentas-por-cobrar.ventas.ver')) return;
      const halladas = await apiLigas.cubiertas(id).catch(() => []);
      if (ficha()?.id === id) ventas.value = halladas;
    },
    { immediate: true },
  );
  const faltan = computed(() => visible.value && faltanVentas(ventas.value, ficha()!.totales.total));
  return { visible, ventas, faltan };
}
