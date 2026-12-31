import { computed, ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiFacturaElectronica } from '../../servicios/factura-electronica.api';
import { claveDeLoVisto, hayAnulacionesSinVer, type AnulacionesPasadas } from './anulaciones-pasadas';

/** Se pregunta al entrar y al cambiar de empresa, solo con Factura electrónica. Si falla, no se avisa de nada. */
export function usarAnulacionesPasadas() {
  const sesion = usarSesion();
  const respuesta = ref<AnulacionesPasadas | null>(null);
  const vistaHasta = ref<string | null>(null);
  const clave = () => claveDeLoVisto(sesion.empresa?.id ?? '', sesion.usuario?.id ?? '');

  async function mirar(): Promise<void> {
    respuesta.value = null;
    if (!sesion.moduloActivo('facturacion-fel')) return;
    vistaHasta.value = localStorage.getItem(clave());
    respuesta.value = await apiFacturaElectronica.anulacionesPasadas().catch(() => null);
  }

  function darPorVisto(): void {
    const hasta = respuesta.value?.ultimaEn;
    if (!hasta) return;
    localStorage.setItem(clave(), hasta);
    vistaHasta.value = hasta;
  }

  watch(() => sesion.empresa?.id, mirar, { immediate: true });
  const aviso = computed(() => (hayAnulacionesSinVer(respuesta.value, vistaHasta.value) ? respuesta.value : null));
  return { aviso, darPorVisto };
}
