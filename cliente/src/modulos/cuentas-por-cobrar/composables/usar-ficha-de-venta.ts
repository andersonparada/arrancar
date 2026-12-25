import { computed, ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiMostrador, type FormaDelMostrador } from '../servicios/mostrador.api';
import { apiVentas, type Venta } from '../servicios/ventas.api';
import { usarAnulacionDeVenta } from './usar-anulacion-de-venta';
import { tomarAvisosDeLaVenta } from './venta-con-factura/avisos-de-la-factura';

const TITULO_POR_OMISION = 'Comprobante de venta';

/** El título y el papel de la forma con que se vendió; si no se pueden leer, los de siempre. */
async function formaDe(venta: Venta): Promise<Pick<FormaDelMostrador, 'tituloDelComprobante' | 'plantilla'>> {
  const formas = venta.factura ? [] : await apiMostrador.formas().catch(() => [] as FormaDelMostrador[]);
  const forma = formas.find((candidata) => candidata.id === venta.formaId);
  return {
    tituloDelComprobante: forma?.tituloDelComprobante ?? TITULO_POR_OMISION,
    plantilla: forma?.plantilla ?? 'ticket_80',
  };
}

/** Qué clase de venta es, en una línea. */
function descripcionDeLaVenta(venta: Venta): string {
  if (venta.estado === 'anulada') return 'Venta anulada';
  const condicion = { contado: 'de contado', credito: 'al crédito', mixto: 'mixta' }[venta.condicion];
  const que = venta.entrega === 'pendiente' ? 'Pedido por entregar' : 'Venta';
  return `${que} ${condicion}, ${venta.factura ? 'factura transcrita' : 'comprobante de control'}`;
}

/** La ficha de una venta: su comprobante como reimpresión y, si el servidor la deja anular, la anulación. */
export function usarFichaDeVenta(ventaId: string) {
  const forma = ref<Awaited<ReturnType<typeof formaDe>>>({
    tituloDelComprobante: TITULO_POR_OMISION,
    plantilla: 'ticket_80',
  });
  const { datos, cargando, fallo } = usarCarga<Venta | null>(
    async () => {
      const venta = await apiVentas.obtener(ventaId);
      forma.value = await formaDe(venta);
      const avisos = tomarAvisosDeLaVenta(ventaId);
      return avisos.length > 0 ? { ...venta, avisos } : venta;
    },
    null,
    'No se pudo abrir la venta.',
  );
  const anulacion = usarAnulacionDeVenta(datos);
  /** Vigente, de control o con la factura transcrita aquí. El servidor dice si hay abonos. */
  const anulable = computed(
    () => datos.value?.estado === 'vigente' && (datos.value.clase === 'control' || !!datos.value.factura),
  );
  const porEntregar = computed(() => anulable.value && datos.value?.entrega === 'pendiente');
  /** Solo quien tiene cliente puede tener recibos de pago. */
  const conRecibos = computed(() => !!datos.value?.clienteId && datos.value.pagos.length > 0);
  const descripcion = computed(() => (datos.value ? descripcionDeLaVenta(datos.value) : ''));
  return { venta: datos, forma, cargando, fallo, anulable, porEntregar, conRecibos, descripcion, anulacion };
}
