import { computed, ref, watch, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { mediosParaCobrar, pagosPedidos, type MedioParaCobrar } from '../edicion-de-cobro';
import { haySoloEfectivo, mediosDeLaVenta } from '../solo-efectivo';
import { apiMostrador, type CreditoDelCliente, type ProductoDelMostrador } from '../../servicios/mostrador.api';
import { apiVentas, type MotivoDeControl, type Venta } from '../../servicios/ventas.api';
import {
  faltaPorCubrir,
  lineasConLote,
  lotesPedidos,
  problemaDeLaEntrega,
  reglasDeLaEntrega,
  resolverLotes,
  cobroAlEntregar,
  propuestaDeCobro,
  textoDeEntregar,
  type ElegidosDeLaEntrega,
  type LineaConLote,
} from './edicion-de-entrega';
import { cambiarEleccion, faltaEnLotes, type CambioDeLotes, type ReglasDeLotes } from '../lotes-de-la-linea';
import { parteEnPantalla } from '../lotes-en-pantalla';
import { usarEnvioDeLaEntrega } from './usar-envio-de-la-entrega';
import { usarPagosDeLaVenta } from './usar-pagos-de-la-venta';
import { usarPermisosDeEntrega } from './usar-permisos-de-venta';

export interface DatosDeLaEntregaEnPantalla {
  venta: Venta | null;
  medios: MedioParaCobrar[];
  /** Con Bancos y caja directa: solo se ofrece efectivo. */
  soloEfectivo: boolean;
  lineas: LineaConLote[];
  reglas: ReglasDeLotes;
  /** Por qué no se pueden escoger los lotes, si no se leyeron las existencias. */
  avisoDeLotes: string | null;
}

export const SIN_EXISTENCIAS_PARA_LOS_LOTES =
  'No se pudieron leer las existencias y aquí no se pueden escoger los lotes. Revise su conexión y toque Reintentar.';

type LotesDeLaEntrega = Pick<DatosDeLaEntregaEnPantalla, 'lineas' | 'reglas' | 'avisoDeLotes'>;

const SIN_LOTES: LotesDeLaEntrega = {
  lineas: [],
  reglas: { hoy: '', autoriza: false, sinExistencia: 'bloquear' },
  avisoDeLotes: null,
};

/** Los lotes de la bodega de la caja; si no se pueden leer y el pedido lleva existencia, se avisa. */
async function lotesDe(
  venta: Venta,
  productos: ProductoDelMostrador[],
  conCultivos: boolean,
): Promise<LotesDeLaEntrega> {
  const existencias = await apiMostrador.existencias(venta.cajaId).catch(() => null);
  if (!existencias) {
    const llevaExistencia = venta.lineas.some(
      (linea) => productos.find((producto) => producto.id === linea.productoId)?.descarga === 'existencia',
    );
    return { ...SIN_LOTES, avisoDeLotes: llevaExistencia ? SIN_EXISTENCIAS_PARA_LOS_LOTES : null };
  }
  if (!existencias.controlaExistencias) return SIN_LOTES;
  const { articulos, hoy, loteVencido, sinExistencia } = existencias;
  const autoriza = loteVencido === 'autorizar';
  const catalogo = { productos, articulos, hoy, sinExistencia, autoriza, conCultivos };
  return { lineas: lineasConLote(venta, catalogo), reglas: reglasDeLaEntrega(catalogo), avisoDeLotes: null };
}

async function traer(
  ventaId: string,
  { conCultivos, conBancos }: { conCultivos: boolean; conBancos: boolean },
): Promise<DatosDeLaEntregaEnPantalla> {
  const [venta, { medios, productos, cajas }] = await Promise.all([
    apiVentas.obtener(ventaId),
    apiMostrador.catalogo(),
  ]);
  const esDirecta = cajas.some((caja) => caja.id === venta.cajaId && caja.clase === 'directa');
  const soloEfectivo = haySoloEfectivo(esDirecta, conBancos);
  const activos = mediosParaCobrar(medios.filter((medio) => medio.activo));
  return {
    venta,
    soloEfectivo,
    medios: mediosDeLaVenta(activos, soloEfectivo),
    ...(await lotesDe(venta, productos, conCultivos)),
  };
}

function usarDatosDeLaEntrega(ventaId: string) {
  const sesion = usarSesion();
  return usarCarga<DatosDeLaEntregaEnPantalla>(
    () =>
      traer(ventaId, {
        conCultivos: sesion.moduloActivo('cultivos'),
        conBancos: sesion.moduloActivo('bancos'),
      }),
    { venta: null, medios: [], soloEfectivo: false, ...SIN_LOTES },
    'No se pudo abrir el pedido.',
  );
}

const pendiente = (venta: Venta | null): boolean => venta?.estado === 'vigente' && venta.entrega === 'pendiente';

/** Los lotes de cada línea: lo propuesto más lo que la persona cambió, y como se muestran. */
function usarLotesDeLaEntrega(datos: Ref<DatosDeLaEntregaEnPantalla>, elegidos: Ref<ElegidosDeLaEntrega>) {
  const resueltos = computed(() => resolverLotes(datos.value.lineas, elegidos.value, datos.value.reglas));
  const partes = computed(() =>
    datos.value.lineas.map((linea) => ({
      lineaId: linea.lineaId,
      parte: parteEnPantalla(linea, resueltos.value[linea.lineaId]!, datos.value.reglas),
      aviso: faltaEnLotes(linea, resueltos.value[linea.lineaId], datos.value.reglas),
    })),
  );
  const cambiarLotes = (lineaId: string, cambio: CambioDeLotes) =>
    (elegidos.value = { ...elegidos.value, [lineaId]: cambiarEleccion(resueltos.value[lineaId]!, cambio) });
  return { resueltos, partes, cambiarLotes };
}

/** Lo que la persona elige: lotes, motivo y pagos; al cargar quedan los de siempre. */
function usarEleccionDeEntrega(ventaId: string) {
  const elegidos = ref<ElegidosDeLaEntrega>({});
  const motivo = ref<MotivoDeControl | null>(null);
  const motivoTexto = ref('');
  const carga = usarDatosDeLaEntrega(ventaId);
  const filas = usarPagosDeLaVenta(() => carga.datos.value.medios);
  // Con los datos ya asignados: la fila de pago propuesta necesita los medios para quedar en efectivo.
  watch(
    carga.datos,
    ({ venta }) => {
      elegidos.value = {};
      if (venta) filas.reiniciar(propuestaDeCobro(venta));
    },
    { flush: 'sync' },
  );
  const lotes = usarLotesDeLaEntrega(carga.datos, elegidos);
  return { carga, filas, motivo, motivoTexto, ...lotes };
}

type Eleccion = ReturnType<typeof usarEleccionDeEntrega>;

/** Lo que falta, lo que se cobra hoy y qué corregir. */
function usarCuentaDeLaEntrega({ carga, filas, resueltos }: Eleccion) {
  const venta = computed(() => carga.datos.value.venta);
  const permisos = usarPermisosDeEntrega();
  const cobro = computed(() => (venta.value ? cobroAlEntregar(venta.value, permisos.value) : undefined));
  const seCobra = computed(() => !!cobro.value?.seCobra);
  const falta = computed(() => (venta.value ? faltaPorCubrir(venta.value) : 0));
  const cobrado = computed(() => (seCobra.value ? filas.pagado.value : 0));
  const problema = computed(() => {
    if (!venta.value) return null;
    const malEscrito = seCobra.value && filas.porRevisar.value ? filas.problema() : null;
    const { lineas, reglas } = carga.datos.value;
    const cuenta = { cobrado: cobrado.value, lineas, reglas, elegidos: resueltos.value, cobro: cobro.value };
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
function pedidoDe({ carga, filas, resueltos, motivo, motivoTexto }: Eleccion, cobrado: number) {
  return {
    pagos: cobrado > 0 ? pagosPedidos(filas.pagos.value, carga.datos.value.medios) : [],
    motivoDeControl: motivo.value,
    motivoDeControlTexto: motivo.value === 'otro' ? motivoTexto.value.trim() : null,
    ...lotesPedidos(carga.datos.value.lineas, resueltos.value),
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
