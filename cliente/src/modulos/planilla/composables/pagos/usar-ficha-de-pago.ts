import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPagos } from '../../servicios/pagos.api';
import type { ArchivoDeBanca } from '../../servicios/pagos.tipos';
import { accionesDelPago } from './acciones-de-pago';
import { numeroDelPago } from './detalles-de-pago';
import { usarAnulacionDePago } from './usar-anulacion-de-pago';
import { usarPermisosDePagos } from './usar-permisos-de-pagos';

/** La lista de una transferencia para la banca en línea: se pide solo cuando se necesita, porque trae cuentas completas. */
function usarArchivoDeBanca(pagoId: string) {
  const archivo = ref<ArchivoDeBanca | null>(null);
  const pidiendo = ref(false);

  async function pedir(): Promise<void> {
    pidiendo.value = true;
    try {
      archivo.value = await apiPagos.archivoDeBanca(pagoId);
    } catch (error) {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudo armar la lista para el banco.');
    } finally {
      pidiendo.value = false;
    }
  }
  return { archivo, pidiendo, pedir, cerrar: () => (archivo.value = null) };
}

/** La ficha de un pago: sus recibos, anularlo y, en una transferencia, pedir la lista para la banca en línea. */
export function usarFichaDePago(pagoId: string) {
  const carga = usarCarga(() => apiPagos.obtener(pagoId), null, 'No se pudo cargar el pago.');
  const permisos = usarPermisosDePagos();
  const pago = carga.datos;
  return {
    pago,
    cargando: carga.cargando,
    numero: computed(() => (pago.value ? numeroDelPago(pago.value) : '')),
    acciones: computed(() => (pago.value ? accionesDelPago(pago.value, permisos) : null)),
    anulacion: usarAnulacionDePago({
      enviar: (datos) => apiPagos.anular(pagoId, datos),
      exito: 'Pago anulado: los recibos vuelven a quedar por pagar.',
      alTerminar: carga.cargar,
    }),
    banca: usarArchivoDeBanca(pagoId),
  };
}
