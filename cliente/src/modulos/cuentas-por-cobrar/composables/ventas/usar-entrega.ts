import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { pagosPedidos, type MedioParaCobrar } from '../edicion-de-cobro';
import { apiMostrador, type CreditoDelCliente, type ProductoDelMostrador } from '../../servicios/mostrador.api';
import { apiVentas, type MotivoDeControl, type Venta } from '../../servicios/ventas.api';
import {
  faltaPorCubrir,
  lineasConLote,
  lotesPedidos,
  lotesPorOmision,
  problemaDeLaEntrega,
  cobroAlEntregar,
  propuestaDeCobro,
  textoDeEntregar,
  type LineaConLote,
} from './edicion-de-entrega';
import { usarEnvioDeLaEntrega } from './usar-envio-de-la-entrega';
import { usarPagosDeLaVenta } from './usar-pagos-de-la-venta';
import { usarPermisosDeEntrega } from './usar-permisos-de-venta';

export interface DatosDeLaEntregaEnPantalla {
  venta: Venta | null;
  medios: MedioParaCobrar[];
  lineas: LineaConLote[];
  /** Por qué no se pueden escoger los lotes, si no se leyeron las existencias. */
  avisoDeLotes: string | null;
}

export const SIN_EXISTENCIAS_PARA_LOS_LOTES =
  'No se pudieron leer las existencias y aquí no se pueden escoger los lotes. Revise su conexión y toque Reintentar.';

type LotesDeLaEntrega = Pick<DatosDeLaEntregaEnPantalla, 'lineas' | 'avisoDeLotes'>;

/** Los lotes de la bodega de la caja; si no se pueden leer y el pedido lleva existencia, se avisa. */
async function lotesDe(venta: Venta, productos: ProductoDelMostrador[]): Promise<LotesDeLaEntrega> {
  const existencias = await apiMostrador.existencias(venta.cajaId).catch(() => null);
  if (!existencias) {
    const llevaExistencia = venta.lineas.some(
      (linea) => productos.find((producto) => producto.id === linea.productoId)?.descarga === 'existencia',
    );
    return { lineas: [], avisoDeLotes: llevaExistencia ? SIN_EXISTENCIAS_PARA_LOS_LOTES : null };
  }
  if (!existencias.controlaExistencias) return { lineas: [], avisoDeLotes: null };
  const { articulos, hoy, loteVencido } = existencias;
  const catalogo = { productos, articulos, hoy, autoriza: loteVencido === 'autorizar' };
  return { lineas: lineasConLote(venta, catalogo), avisoDeLotes: null };
}

async function traer(ventaId: string): Promise<DatosDeLaEntregaEnPantalla> {
  const [venta, { medios, productos }] = await Promise.all([apiVentas.obtener(ventaId), apiMostrador.catalogo()]);
  return {
    venta,
    medios: medios.filter((medio) => medio.activo).map((m) => ({ ...m, esCheque: m.claveDeSistema === 'cheque' })),
    ...(await lotesDe(venta, productos)),
  };
}

const usarDatosDeLaEntrega = (ventaId: string) =>
  usarCarga<DatosDeLaEntregaEnPantalla>(
    () => traer(ventaId),
    { venta: null, medios: [], lineas: [], avisoDeLotes: null },
    'No se pudo abrir el pedido.',
  );

const pendiente = (venta: Venta | null): boolean => venta?.estado === 'vigente' && venta.entrega === 'pendiente';

/** Lo que la persona elige: lotes, motivo y pagos; al cargar quedan los de siempre. */
function usarEleccionDeEntrega(ventaId: string) {
  const elegidos = ref<Record<string, string>>({});
  const motivo = ref<MotivoDeControl | null>(null);
  const motivoTexto = ref('');
  const carga = usarDatosDeLaEntrega(ventaId);
  const filas = usarPagosDeLaVenta(() => carga.datos.value.medios);
  // Con los datos ya asignados: la fila de pago propuesta necesita los medios para quedar en efectivo.
  watch(
    carga.datos,
    ({ venta, lineas }) => {
      elegidos.value = lotesPorOmision(lineas);
      if (venta) filas.reiniciar(propuestaDeCobro(venta));
    },
    { flush: 'sync' },
  );
  return { carga, filas, elegidos, motivo, motivoTexto };
}

type Eleccion = ReturnType<typeof usarEleccionDeEntrega>;

/** Lo que falta, lo que se cobra hoy y qué corregir. */
function usarCuentaDeLaEntrega({ carga, filas, elegidos }: Eleccion) {
  const venta = computed(() => carga.datos.value.venta);
  const permisos = usarPermisosDeEntrega();
  const cobro = computed(() => (venta.value ? cobroAlEntregar(venta.value, permisos.value) : undefined));
  const seCobra = computed(() => !!cobro.value?.seCobra);
  const falta = computed(() => (venta.value ? faltaPorCubrir(venta.value) : 0));
  const cobrado = computed(() => (seCobra.value ? filas.pagado.value : 0));
  const problema = computed(() => {
    if (!venta.value) return null;
    const malEscrito = seCobra.value && filas.porRevisar.value ? filas.problema() : null;
    const { lineas } = carga.datos.value;
    const cuenta = { cobrado: cobrado.value, lineas, elegidos: elegidos.value, cobro: cobro.value };
    return malEscrito ?? problemaDeLaEntrega(venta.value, cuenta) ?? (cobrado.value > 0 ? filas.problema() : null);
  });
  const textoDelBoton = computed(() => {
    if (!venta.value) return '';
    return seCobra.value && filas.porRevisar.value ? 'Entregar el pedido' : textoDeEntregar(venta.value, cobrado.value);
  });
  return { venta, cobro, seCobra, falta, cobrado, problema, textoDelBoton };
}

/** El motivo de control que la entrega exige y todavía no se elige. */
function problemaDelMotivo(pedido: boolean, { motivo, motivoTexto }: Eleccion): string | null {
  if (!pedido) return null;
  if (!motivo.value) return 'Elija el motivo por el que esta venta es de control.';
  return motivo.value === 'otro' && !motivoTexto.value.trim() ? 'Escriba el detalle del motivo.' : null;
}

/** Lo que se manda al entregar. */
function pedidoDe({ carga, filas, elegidos, motivo, motivoTexto }: Eleccion, cobrado: number) {
  return {
    pagos: cobrado > 0 ? pagosPedidos(filas.pagos.value, carga.datos.value.medios) : [],
    motivoDeControl: motivo.value,
    motivoDeControlTexto: motivo.value === 'otro' ? motivoTexto.value.trim() : null,
    lotes: lotesPedidos(carga.datos.value.lineas, elegidos.value),
  };
}

/** La deuda, el límite y lo que tiene a favor el cliente, para verlo antes de confirmar una entrega que se fía. */
function usarCreditoDeLaEntrega(clienteId: () => string | null) {
  const credito = ref<CreditoDelCliente | null>(null);
  watch(
    clienteId,
    async (id) => {
      // Sin permiso de fiar no se muestra: la entrega la decide el servidor.
      credito.value = id ? await apiMostrador.creditoDelCliente(id).catch(() => null) : null;
    },
    { immediate: true },
  );
  return credito;
}

/** El éxito y los avisos con que el servidor dejó la entrega (límite pasado, efectivo fuera del turno). */
function avisarDeLaEntrega(venta: Venta): void {
  const avisos = usarAvisos();
  avisos.exito('Pedido entregado.');
  venta.avisos?.forEach((aviso) => avisos.info(aviso));
}

/** Todo lo de «Entregar pedido»: lo que falta cobrar, los lotes, el motivo, la autorización y el envío. */
export function usarEntrega(ventaId: string) {
  const router = useRouter();
  const eleccion = usarEleccionDeEntrega(ventaId);
  const cuenta = usarCuentaDeLaEntrega(eleccion);
  const { venta, falta, cobrado } = cuenta;
  const irALaFicha = () => void router.push({ name: 'cuentas-por-cobrar.venta', params: { ventaId } });
  const porFinanciar = () => (venta.value?.condicion === 'contado' ? 0 : falta.value - cobrado.value);
  const credito = usarCreditoDeLaEntrega(() => (porFinanciar() > 0 ? (venta.value?.clienteId ?? null) : null));
  const envio = usarEnvioDeLaEntrega({
    venta: () => venta.value,
    porFinanciar: () => porFinanciar(),
    cobrado: () => cobrado.value,
    pedido: () => pedidoDe(eleccion, cobrado.value),
    alEntregar: (entregada) => (avisarDeLaEntrega(entregada), irALaFicha()),
    alYaNoEstar: irALaFicha,
  });

  const motivoPedido = computed(() => envio.motivoPedido.value || !!venta.value?.pideMotivoAlEntregar);
  const problema = computed(() => cuenta.problema.value ?? problemaDelMotivo(motivoPedido.value, eleccion));
  const puedeEntregarse = computed(() => pendiente(venta.value));

  return { ...eleccion, ...cuenta, ...envio, motivoPedido, problema, credito, puedeEntregarse };
}
