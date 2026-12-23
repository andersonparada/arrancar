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
}

/** Los lotes de la bodega de la caja; si no se pueden leer, el servidor dirá qué falta. */
async function lineasDe(venta: Venta, productos: ProductoDelMostrador[]): Promise<LineaConLote[]> {
  const existencias = await apiMostrador.existencias(venta.cajaId).catch(() => null);
  if (!existencias?.controlaExistencias) return [];
  const { articulos, hoy, loteVencido } = existencias;
  return lineasConLote(venta, { productos, articulos, hoy, autoriza: loteVencido === 'autorizar' });
}

async function traer(ventaId: string): Promise<DatosDeLaEntregaEnPantalla> {
  const [venta, { medios, productos }] = await Promise.all([apiVentas.obtener(ventaId), apiMostrador.catalogo()]);
  return {
    venta,
    medios: medios.filter((medio) => medio.activo).map((m) => ({ ...m, esCheque: m.claveDeSistema === 'cheque' })),
    lineas: await lineasDe(venta, productos),
  };
}

function usarDatosDeLaEntrega(ventaId: string, alCargar: (datos: DatosDeLaEntregaEnPantalla) => void) {
  return usarCarga<DatosDeLaEntregaEnPantalla>(
    async () => {
      const datos = await traer(ventaId);
      alCargar(datos);
      return datos;
    },
    { venta: null, medios: [], lineas: [] },
    'No se pudo abrir el pedido.',
  );
}

const pendiente = (venta: Venta | null): boolean => venta?.estado === 'vigente' && venta.entrega === 'pendiente';

/** Lo que la persona elige: lotes, motivo y pagos; al cargar quedan los de siempre. */
function usarEleccionDeEntrega(ventaId: string) {
  const elegidos = ref<Record<string, string>>({});
  const motivo = ref<MotivoDeControl | null>(null);
  const motivoTexto = ref('');
  const carga = usarDatosDeLaEntrega(ventaId, (datos) => {
    elegidos.value = lotesPorOmision(datos.lineas);
    if (datos.venta) filas.reiniciar(propuestaDeCobro(datos.venta));
  });
  const filas = usarPagosDeLaVenta(() => carga.datos.value.medios);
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
    const { lineas } = carga.datos.value;
    const cuenta = { cobrado: cobrado.value, lineas, elegidos: elegidos.value, cobro: cobro.value };
    return problemaDeLaEntrega(venta.value, cuenta) ?? (cobrado.value > 0 ? filas.problema() : null);
  });
  const textoDelBoton = computed(() => (venta.value ? textoDeEntregar(venta.value, cobrado.value) : ''));
  return { venta, cobro, seCobra, falta, cobrado, problema, textoDelBoton };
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

  return { ...eleccion, ...cuenta, ...envio, credito, puedeEntregarse: computed(() => pendiente(venta.value)) };
}
