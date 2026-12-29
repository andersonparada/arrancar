import { computed, ref, watch, type Ref } from 'vue';
import { anticipoDe, type CamposDelAnticipo } from '../cobros/edicion-de-cobro';
import { pagosPedidos, type MedioParaCobrar } from '../edicion-de-cobro';
import { erroresDelAnticipo } from '../pagos-en-caja/edicion-de-pago';
import type { DatosDelCobro } from '../usar-cobro';
import type { CondicionDeVenta, MotivoDeControl } from '../../servicios/ventas.api';
import {
  ELECCION_DE_CONTADO,
  exigeElTotal,
  llevaPagos,
  problemaDeLaCondicion,
  type EleccionDeCondicion,
} from './condicion-de-venta';
import { usarClienteDeLaVenta } from './usar-cliente-de-la-venta';
import { usarPagosDeLaVenta } from './usar-pagos-de-la-venta';

export interface EntradasDelCobro {
  abierta: () => boolean;
  total: () => number;
  medios: () => MedioParaCobrar[];
  motivoPedido: () => boolean;
  /** «Es un pedido», compartido con el carrito. */
  esPedido: Ref<boolean>;
  /** La condición con que se abre la ventana: la primera que se puede. */
  condicionInicial: () => CondicionDeVenta;
  /** Lo que impide vender hoy lo del carrito si no es un pedido. */
  problemaSinPedido: () => string | null;
  /** La forma elegida pide factura electrónica. */
  certificador?: () => boolean;
}

const anticipoVacio = (): CamposDelAnticipo => ({
  naturaleza: null,
  referenciaDeContrato: '',
  fechaPactada: '',
  autorizacionDelRecibo: '',
  serieDelRecibo: '',
  numeroDelRecibo: '',
});

function usarMotivo(entradas: EntradasDelCobro, eleccion: () => EleccionDeCondicion) {
  const motivo = ref<MotivoDeControl | null>(null);
  const motivoTexto = ref('');
  watch([entradas.motivoPedido, () => eleccion().esPedido], ([pedido, esPedido]) => {
    if (!esPedido && motivo.value === 'pedido_sin_entrega') motivo.value = null;
    if (pedido && esPedido && !motivo.value) motivo.value = 'pedido_sin_entrega';
  });
  function problema(): string | null {
    if (!entradas.motivoPedido()) return null;
    if (!motivo.value) return 'Elija el motivo por el que esta venta es de control.';
    return motivo.value === 'otro' && !motivoTexto.value.trim() ? 'Escriba el detalle del motivo.' : null;
  }
  /** Al reabrir la ventana nada cambia y el `watch` no corre: el motivo del pedido se vuelve a proponer aquí. */
  function reiniciar(esPedido: boolean): void {
    motivo.value = entradas.motivoPedido() && esPedido ? 'pedido_sin_entrega' : null;
    motivoTexto.value = '';
  }
  return { motivo, motivoTexto, problema, reiniciar };
}

/** Las filas vuelven a su punto de partida cuando cambia la condición: el total si es de contado, vacía si es parcial. */
function reiniciarAlCambiar(
  entradas: EntradasDelCobro,
  eleccion: () => EleccionDeCondicion,
  reiniciar: (monto: number) => void,
): void {
  watch(
    () => Object.values(eleccion()).join(),
    () => reiniciar(exigeElTotal(eleccion()) ? entradas.total() : 0),
  );
}

interface Partes {
  eleccion: Ref<EleccionDeCondicion>;
  cliente: ReturnType<typeof usarClienteDeLaVenta>;
  filas: ReturnType<typeof usarPagosDeLaVenta>;
  anticipo: Ref<CamposDelAnticipo>;
  nombreEnFactura: Ref<string>;
}

const conAnticipo = (eleccion: EleccionDeCondicion, pagado: number) => eleccion.esPedido && pagado > 0;

/** Lo que se manda al registrar. */
function facturaDe(entradas: EntradasDelCobro, { cliente, nombreEnFactura }: Partes) {
  if (!entradas.certificador?.()) return {};
  return { nombreEnFactura: cliente.clienteId.value ? '' : nombreEnFactura.value };
}

function datosDe(entradas: EntradasDelCobro, partes: Partes) {
  const { eleccion, cliente, filas, anticipo } = partes;
  return (motivo: MotivoDeControl | null, motivoTexto: string): DatosDelCobro => {
    const elegida = eleccion.value;
    const conPagos = llevaPagos(elegida);
    return {
      pagos: conPagos ? pagosPedidos(filas.pagos.value, entradas.medios()) : [],
      motivo,
      motivoTexto,
      clienteId: cliente.clienteId.value,
      condicion: elegida.condicion,
      entrega: elegida.esPedido ? 'pendiente' : 'entregada',
      anticipo: conPagos && conAnticipo(elegida, filas.pagado.value) ? anticipoDe(anticipo.value) : undefined,
      ...facturaDe(entradas, partes),
    };
  };
}

type Eleccion = Ref<EleccionDeCondicion>;

/** Al abrir, todo vuelve a lo de siempre: de contado, sin cliente y un pago en efectivo por el total. */
function empezarAlAbrir(
  entradas: EntradasDelCobro,
  { eleccion, cliente, filas, anticipo, nombreEnFactura }: Partes,
  motivo: ReturnType<typeof usarMotivo>,
): void {
  watch(entradas.abierta, (abierta) => {
    if (!abierta) return;
    eleccion.value = {
      ...ELECCION_DE_CONTADO,
      condicion: entradas.condicionInicial(),
      esPedido: entradas.esPedido.value,
    };
    anticipo.value = anticipoVacio();
    nombreEnFactura.value = '';
    motivo.reiniciar(entradas.esPedido.value);
    cliente.elegir(null);
    filas.reiniciar(entradas.total());
  });
}

/** La cuenta de la venta: lo que se paga hoy, a quién y si alguna cifra está mal escrita. */
function usarCuenta(entradas: EntradasDelCobro, { eleccion, cliente, filas }: Partes) {
  return computed(() => {
    const conPagos = llevaPagos(eleccion.value);
    return {
      eleccion: eleccion.value,
      total: entradas.total(),
      pagado: conPagos ? filas.pagado.value : 0,
      conCliente: cliente.clienteId.value !== null,
      porRevisar: conPagos && filas.porRevisar.value,
    };
  });
}

/** La cuenta de la venta y lo primero que hay que corregir. */
function usarRevision(entradas: EntradasDelCobro, partes: Partes, problemaDelMotivo: () => string | null) {
  const { eleccion, filas, anticipo } = partes;
  const cuenta = usarCuenta(entradas, partes);
  // Con una cifra mal escrita la sección del anticipo no se cierra.
  const pideAnticipo = computed(() => {
    const { pagado, porRevisar } = cuenta.value;
    return conAnticipo(eleccion.value, pagado) || (eleccion.value.esPedido && porRevisar);
  });
  const faltaDelAnticipo = () =>
    pideAnticipo.value ? (Object.values(erroresDelAnticipo(anticipo.value))[0] ?? null) : null;
  const delPago = () => (llevaPagos(eleccion.value) ? filas.problema() : null);
  const sinPedido = () => (eleccion.value.esPedido ? null : entradas.problemaSinPedido());
  const problema = computed(
    () =>
      // Lo mal escrito se explica antes que nada: comparar contra esa cifra daría un motivo que no es.
      (cuenta.value.porRevisar ? delPago() : null) ??
      problemaDeLaCondicion(cuenta.value) ??
      sinPedido() ??
      delPago() ??
      faltaDelAnticipo() ??
      problemaDelMotivo(),
  );
  return { cuenta, pideAnticipo, problema };
}

/** El estado de la ventana de cobro: a quién, en qué condición, con qué se paga y qué falta. */
export function usarFormularioDeCobro(entradas: EntradasDelCobro) {
  const eleccion: Eleccion = ref({ ...ELECCION_DE_CONTADO });
  const anticipo = ref(anticipoVacio());
  const cliente = usarClienteDeLaVenta(() => eleccion.value.condicion !== 'contado');
  const filas = usarPagosDeLaVenta(entradas.medios);
  const motivo = usarMotivo(entradas, () => eleccion.value);
  const nombreEnFactura = ref('');
  const partes: Partes = { eleccion, cliente, filas, anticipo, nombreEnFactura };
  reiniciarAlCambiar(entradas, () => eleccion.value, filas.reiniciar);
  empezarAlAbrir(entradas, partes, motivo);
  watch(
    () => eleccion.value.esPedido,
    (esPedido) => (entradas.esPedido.value = esPedido),
  );
  const armar = datosDe(entradas, partes);

  return {
    ...{ eleccion, anticipo, cliente, filas, nombreEnFactura },
    ...{ motivo: motivo.motivo, motivoTexto: motivo.motivoTexto },
    ...usarRevision(entradas, partes, motivo.problema),
    datos: () => armar(motivo.motivo.value, motivo.motivoTexto.value),
  };
}
