import { computed, ref, watch, type Ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiMostrador, type FormaDelMostrador } from '../servicios/mostrador.api';
import { apiVentas, type Venta } from '../servicios/ventas.api';
import { hayQueDevolver, textoDeDevolver } from './devoluciones-de-venta/hay-que-devolver';
import { usarDevolucionesDeLaVenta } from './devoluciones-de-venta/usar-devoluciones-de-la-venta';
import { usarAnulacionDeVenta } from './usar-anulacion-de-venta';
import { tomarAvisosDeLaVenta } from './venta-con-factura/avisos-de-la-factura';

const TITULO_POR_OMISION = 'Comprobante de venta';

/** El título y el papel de la forma con que se vendió; si no se pueden leer, los de siempre. */
async function formaDe(venta: Venta): Promise<Pick<FormaDelMostrador, 'tituloDelComprobante' | 'plantilla'>> {
  const formas =
    venta.factura || venta.facturaElectronica ? [] : await apiMostrador.formas().catch(() => [] as FormaDelMostrador[]);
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
  if (venta.facturaElectronica) return `${que} ${condicion}, factura electrónica`;
  return `${que} ${condicion}, ${venta.factura ? 'factura transcrita' : 'comprobante de control'}`;
}

/** La venta con factura electrónica sigue lo que diga su bloque «Factura». */
const vivaAqui = (venta: Venta | null) =>
  venta?.estado === 'vigente' && !venta.facturaElectronica && (venta.clase === 'control' || !!venta.factura);

/** Con mercadería devuelta o factura ligada hay que anular eso primero. */
const conAlgoAntes = (venta: Venta | null) => !!venta?.facturaLigada || !!Number(venta?.devuelto ?? 0);

const sePuedeAnular = (venta: Venta | null) =>
  !conAlgoAntes(venta) && (!!venta?.facturaElectronica?.acciones.anular || vivaAqui(venta));

/** La de la factura del día se puede devolver: la factura no cambia. Con otra factura, primero se anula. */
const admiteDevolver = ({ facturaLigada }: Venta) => !facturaLigada || !!facturaLigada.delDia;

const seOfreceDevolver = (venta: Venta): boolean =>
  venta.facturaElectronica
    ? !!venta.facturaElectronica.puedeDevolver
    : admiteDevolver(venta) && vivaAqui(venta) && venta.entrega === 'entregada';

/** De la certificada lo dice el servidor; con la nota emitida, lo que falta es terminarla. */
function textoDeLaDevolucion(venta: Venta | null): string | null {
  if (!venta || !seOfreceDevolver(venta) || !hayQueDevolver(venta)) return null;
  const porCompletar = venta.facturaElectronica?.devolucion?.estado === 'por_completar';
  return porCompletar ? 'Terminar la devolución' : textoDeDevolver(venta.lineas);
}

const faltaEntregarla = (venta: Venta | null) =>
  venta?.estado === 'vigente' && venta.entrega === 'pendiente' && (sePuedeAnular(venta) || !!venta.facturaElectronica);

/** Qué se puede hacer desde la ficha, según lo que dice la venta; el servidor confirma cada cosa. */
function usarAccionesDeLaFicha(venta: Ref<Venta | null>, abrirLaAnulacion: boolean) {
  const anulacion = usarAnulacionDeVenta(venta);
  const anulable = computed(() => sePuedeAnular(venta.value));
  /** Se ofrece devolver de lo entregado que todavía no ha vuelto entero; si se puede, lo dice el servidor. */
  const devolver = computed(() => textoDeLaDevolucion(venta.value));
  const porEntregar = computed(() => faltaEntregarla(venta.value));
  /** Solo quien tiene cliente puede tener recibos de pago. */
  const conRecibos = computed(() => !!venta.value?.clienteId && venta.value.pagos.length > 0);
  const { devoluciones, fallo: falloDeDevoluciones } = usarDevolucionesDeLaVenta(venta);
  /** Quien venía de devolver y prefirió anular: la ventana se abre sola. */
  if (abrirLaAnulacion) watch(anulable, (puede) => (anulacion.abierta.value = puede), { once: true });
  return { anulacion, anulable, devolver, porEntregar, conRecibos, devoluciones, falloDeDevoluciones };
}

/** La ficha de una venta: su comprobante como reimpresión y, si el servidor la deja anular, la anulación. */
export function usarFichaDeVenta(ventaId: string, abrirLaAnulacion = false) {
  const forma = ref<Awaited<ReturnType<typeof formaDe>>>({
    tituloDelComprobante: TITULO_POR_OMISION,
    plantilla: 'ticket_80',
  });
  const { datos, cargando, fallo, cargar } = usarCarga<Venta | null>(
    async () => {
      const venta = await apiVentas.obtener(ventaId);
      forma.value = await formaDe(venta);
      const avisos = tomarAvisosDeLaVenta(ventaId);
      return avisos.length > 0 ? { ...venta, avisos } : venta;
    },
    null,
    'No se pudo abrir la venta.',
  );
  const acciones = usarAccionesDeLaFicha(datos, abrirLaAnulacion);
  /** Sin el «Cargando»: para esperar la respuesta del certificador sin mover la pantalla. */
  const refrescar = async () => {
    datos.value = await apiVentas.obtener(ventaId).catch(() => datos.value);
  };
  const descripcion = computed(() => (datos.value ? descripcionDeLaVenta(datos.value) : ''));
  return { venta: datos, forma, cargando, fallo, cargar, refrescar, descripcion, ...acciones };
}
