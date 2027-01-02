import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { confirmarElMesCerrado } from '@/modulos/core/utilidades/confirmar-mes-cerrado';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiVentas, type Venta, type VentaConFacturaPedida, type VentaPedida } from '../../servicios/ventas.api';
import { duenoDe } from '../dueno-de-la-venta';
import { usarCobro } from '../usar-cobro';
import { ventaPendienteDe } from '../venta-pendiente';
import { usarSalidaSinConfirmar } from '../usar-salida-sin-confirmar';
import { usarClienteDeLaVenta } from '../ventas/usar-cliente-de-la-venta';
import { problemaDeLaFactura, renglonesQueDescargan, resumenDelRegistro, ventaConFactura } from './edicion-de-factura';
import { dejarAvisosDeLaVenta } from './avisos-de-la-factura';
import { despuesDeRegistrar, type FacturaRegistrada, type Salidas } from './despues-de-registrar';
import { conceptoQueImpide } from './concepto-de-los-renglones';
import { fijarLaCajaPendiente, otraFacturaSinConfirmar } from './factura-sin-confirmar';
import { usarErroresDeFactura } from './usar-errores-de-factura';
import { usarDatosDeFactura } from './usar-datos-de-factura';
import { usarLineasDeFactura } from './usar-lineas-de-factura';
import { usarPagoDeFactura } from './usar-pago-de-factura';
import { crearEnlaceDeLiga, type EnlaceDeLiga, type LigaDeLaVenta as Liga } from './usar-liga-de-la-venta';
import { resumenDeLasElegidas } from './factura-ligada';
import { preguntaDeRegistro } from './pregunta-de-registro';
import { usarLigaEnElFormulario } from './usar-liga-en-el-formulario';
import { preguntaDe } from '@/modulos/core/utilidades/ventas-anotadas';

interface Partes {
  factura: ReturnType<typeof usarDatosDeFactura>['factura'];
  limpiar: () => void;
  tipo: ReturnType<typeof usarDatosDeFactura>['tipo'];
  lineas: ReturnType<typeof usarLineasDeFactura>;
  cliente: ReturnType<typeof usarClienteDeLaVenta>;
  pago: ReturnType<typeof usarPagoDeFactura>;
}

/** Lo primero que impide registrar; sin ninguna forma de pago posible, eso se dice antes que nada. */
function primerProblema({ factura, tipo, lineas, cliente, pago }: Partes): string | null {
  return (
    tipo.motivo ??
    pago.sinSalida.value ??
    problemaDeLaFactura({
      factura: factura.value,
      lineas: lineas.lineas.value,
      carrito: lineas.carrito.value,
      conCliente: !!cliente.clienteId.value,
    }) ??
    lineas.problemaDeRenglones.value ??
    pago.problema()
  );
}

/** Deja todo listo para escribir la siguiente factura. */
function limpiarTodo({ limpiar, lineas, cliente, pago }: Partes): void {
  limpiar();
  lineas.reiniciar();
  cliente.elegir(null);
  pago.limpiar();
}

/** Lo que se está escribiendo: la factura, el cliente, los renglones y el pago. */
function usarFormularioDeFactura() {
  const datos = usarDatosDeFactura();
  const lineas = usarLineasDeFactura(() => datos.catalogo.datos.value, datos.lectura.existencias);
  const cliente = usarClienteDeLaVenta(() => datos.factura.value.condicion !== 'contado');
  const pago = usarPagoDeFactura(datos.factura, () => lineas.totales.value.total, {
    medios: () => datos.catalogo.datos.value.medios,
    esDirecta: () => datos.puesto.esDirecta.value,
  });
  const partes = { ...datos, lineas, cliente, pago };
  return { ...partes, problema: computed(() => primerProblema(partes)), limpiar: () => limpiarTodo(partes) };
}

type Formulario = ReturnType<typeof usarFormularioDeFactura>;

/** Registra lo ya armado y reparte el rechazo en sus casillas. */
async function mandarConFactura(
  venta: VentaPedida,
  lineas: Formulario['lineas'],
  { errores, enlace }: { errores: ReturnType<typeof usarErroresDeFactura>; enlace: EnlaceDeLiga },
) {
  errores.limpiar();
  const claves = lineas.lineas.value.map((linea) => linea.clave);
  try {
    return (await apiVentas.registrarConFactura(venta as unknown as VentaConFacturaPedida)) as Venta;
  } catch (error) {
    const halladas = preguntaDe(error);
    if (halladas) enlace.preguntar(halladas);
    else errores.recibir(error, claves);
    throw error;
  }
}

/** El envío reutiliza el cobro del mostrador: misma clave al reintentar y las mismas autorizaciones. */
function usarEnvio({ puesto, factura, tipo, lineas, problema }: Formulario) {
  const errores = usarErroresDeFactura();
  const enlace = crearEnlaceDeLiga();
  const cobro = usarCobro({
    cajaId: () => puesto.cajaId.value,
    formaId: () => null,
    esDirecta: () => puesto.esDirecta.value,
    lineas: () => lineas.carrito.value,
    totales: () => lineas.totales.value,
    huellaExtra: () =>
      JSON.stringify([factura.value, lineas.lineas.value.map((linea) => linea.precio), enlace.otra.value]),
    preparar: (venta) => ({
      ...venta,
      ...ventaConFactura(venta, factura.value, lineas.lineas.value),
      tipoConfirmado: !!tipo.aviso,
      ...enlace.otra.value,
    }),
    pendiente: ventaPendienteDe('factura', duenoDe(usarSesion())),
    otraVenta: (pendiente) => otraFacturaSinConfirmar(pendiente, factura.value),
    enviar: (venta) => mandarConFactura(venta, lineas, { errores, enlace }),
  });
  fijarLaCajaPendiente(puesto.cajaId, cobro);
  return { cobro, errores, enlace, problema: problemaConLaPendiente(cobro, problema) };
}

type Cobro = ReturnType<typeof usarCobro>;

/** Con otra factura sin confirmar, eso va antes que cualquier dato que falte. */
const problemaConLaPendiente = (cobro: Cobro, delFormulario: Formulario['problema']) =>
  computed(() => {
    const conDuda = cobro.sinConfirmar.value && !cobro.yaGuardada.value;
    return (conDuda ? cobro.impedimento() : null) ?? delFormulario.value;
  });

/** A dónde se va con la venta hecha: a su ficha o, sin permiso, de vuelta al formulario limpio. */
function salidasDe(formulario: Formulario, cobro: Cobro) {
  const router = useRouter();
  const sesion = usarSesion();
  const registrada = ref<FacturaRegistrada | null>(null);
  /** Cuántas veces se limpió: la pantalla vuelve a armar el formulario, con el foco al principio. */
  const vuelta = ref(0);
  const salidas: Salidas = {
    puedeVerLaVenta: () => sesion.puede('cuentas-por-cobrar.ventas.ver'),
    abrirLaFicha: (ventaId, avisos, porCobrar) => {
      dejarAvisosDeLaVenta(ventaId, avisos);
      const query = porCobrar ? { cobrar: '1' } : {};
      return router.push({ name: 'cuentas-por-cobrar.venta', params: { ventaId }, query });
    },
    seguirAqui: (hecha) => {
      registrada.value = hecha;
      formulario.limpiar();
      cobro.terminar();
      vuelta.value++;
      void formulario.lectura.recargar();
    },
  };
  return { registrada, vuelta, salidas };
}

function usarDespuesDeRegistrar(formulario: Formulario, cobro: Cobro) {
  const { registrada, vuelta, salidas } = salidasDe(formulario, cobro);
  watch(cobro.venta, async (venta) => {
    if (!venta) return;
    usarAvisos().exito('Venta registrada.');
    await despuesDeRegistrar(venta, formulario.factura.value, salidas);
  });
  return { registrada, vuelta, salidas };
}

/** La misma confirmación para toda factura: el mes cerrado y, con el resumen, el tipo que no es del régimen. */
async function confirmar({ factura, tipo }: Formulario, titulo: string, mensaje: string): Promise<boolean> {
  if (!(await confirmarElMesCerrado(tipo.avisoDeMesCerrado))) return false;
  return usarAvisos().confirmar(preguntaDeRegistro({ titulo, mensaje }, factura.value.tipoDte, tipo.aviso));
}

/** Las ventas elegidas desde el aviso: no se vende ni se cobra, solo se les anota la factura. */
async function confirmarYLigar(formulario: Formulario, liga: Liga): Promise<void> {
  const elegidas = liga.elegidas.value!;
  const nombre = formulario.cliente.cliente.value?.nombre ?? '';
  const mensaje = resumenDeLasElegidas(formulario.factura.value, nombre, elegidas);
  if (await confirmar(formulario, 'Registrar la factura', mensaje)) await liga.registrarElegidas();
}

/** Lo que impide registrar, según se vaya a vender o solo a anotar la factura de las ventas elegidas. */
function usarBloqueo({ lineas, tipo }: Formulario, { cobro, problema }: ReturnType<typeof usarEnvio>, liga: Liga) {
  return computed(() => {
    if (!liga.elegidas.value) {
      return problema.value ?? conceptoQueImpide(lineas.sinConcepto.value, liga.puedeEstarAnotada.value);
    }
    const conDuda = cobro.sinConfirmar.value && !cobro.yaGuardada.value;
    return (conDuda ? cobro.impedimento() : null) ?? tipo.motivo ?? liga.falta.value;
  });
}

/** Confirma con el resumen de lo que va a pasar y registra. */
async function confirmarYRegistrar(
  formulario: Formulario,
  cobro: ReturnType<typeof usarCobro>,
  puedeEstarAnotada: boolean,
): Promise<void> {
  const { factura, lineas, cliente, pago, catalogo } = formulario;
  const mensaje = resumenDelRegistro({
    factura: factura.value,
    cliente: cliente.cliente.value?.nombre ?? '',
    renglones: renglonesQueDescargan(lineas.lineas.value, catalogo.datos.value.productos),
    total: lineas.totales.value.total,
    pagado: pago.pagadoAhora.value,
    enMonto: formatearMonto,
    puedeEstarAnotada,
  });
  if (!(await confirmar(formulario, 'Registrar la venta', mensaje))) return;
  await cobro.cobrar({
    ...{ pagos: pago.pedidos(), motivo: null, motivoTexto: '' },
    clienteId: cliente.clienteId.value,
    condicion: factura.value.condicion,
  });
}

/** La pantalla «Venta con factura»: escribir la factura hecha en otro sistema y registrarla de una vez. */
export function usarVentaConFactura() {
  const formulario = usarFormularioDeFactura();
  const envio = usarEnvio(formulario);
  const { cobro, errores, enlace } = envio;
  usarSalidaSinConfirmar(cobro.sinConfirmar, () => !!formulario.factura.value.numero && !cobro.venta.value);
  const { salidas, ...despues } = usarDespuesDeRegistrar(formulario, cobro);
  const liga = usarLigaEnElFormulario(formulario, { cobro, enlace, salidas });
  const bloqueo = usarBloqueo(formulario, envio, liga);

  async function registrar(): Promise<void> {
    if (bloqueo.value || cobro.cobrando.value || liga.enviando.value) return;
    if (liga.elegidas.value) return confirmarYLigar(formulario, liga);
    await confirmarYRegistrar(formulario, cobro, liga.puedeEstarAnotada.value);
  }

  return { ...formulario, ...despues, liga, problema: bloqueo, cobro, errores, registrar };
}
