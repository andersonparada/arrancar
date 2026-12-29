import { computed, onMounted, onUnmounted, ref } from 'vue';
import { apiFacturaElectronica, type FacturaElectronica } from '../../servicios/factura-electronica.api';
import { sigueEsperando } from './mensajes-de-factura';

const CADA_MS = 2000;
const HASTA_MS = 20000;

function usarConsulta(ventaId: string) {
  const factura = ref<FacturaElectronica | null>(null);
  const consultando = ref(false);

  async function consultar(): Promise<void> {
    consultando.value = true;
    // Un fallo de red no es un error de la venta: se sigue preguntando y el mensaje ya lo dice.
    factura.value = await apiFacturaElectronica.delMostrador(ventaId).catch(() => factura.value);
    consultando.value = false;
  }

  return { factura, consultando, consultar };
}

/** Pregunta por la factura recién pedida cada dos segundos hasta veinte; después solo si el cajero lo pide. */
export function usarEsperaDeFactura(ventaId: string) {
  const { factura, consultando, consultar } = usarConsulta(ventaId);
  const agotado = ref(false);
  let reloj: ReturnType<typeof setTimeout> | undefined;
  let esperado = 0;
  let cerrada = false;

  async function seguir(): Promise<void> {
    await consultar();
    if (cerrada) return;
    agotado.value = esperado >= HASTA_MS;
    if (agotado.value || !sigueEsperando(factura.value)) return;
    esperado += CADA_MS;
    reloj = setTimeout(() => void seguir(), CADA_MS);
  }

  onMounted(seguir);
  onUnmounted(() => {
    cerrada = true;
    clearTimeout(reloj);
  });
  const esperando = computed(() => !agotado.value && sigueEsperando(factura.value));
  return { factura, agotado, esperando, consultando, consultar };
}
