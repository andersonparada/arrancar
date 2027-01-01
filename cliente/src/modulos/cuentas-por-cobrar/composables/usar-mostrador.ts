import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { conUnidades } from './unidades-de-la-venta';
import { mediosParaCobrar } from './edicion-de-cobro';
import { haySoloEfectivo, mediosDeLaVenta } from './solo-efectivo';
import type { DetalleDeLinea } from './lotes-en-pantalla';
import { avisosDeCupo, estadosConCupo } from './menu-del-mostrador';
import { usarBloqueoDelMostrador } from './usar-bloqueo-del-mostrador';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';
import { duenoDe } from './dueno-de-la-venta';
import { ventaPendienteDe } from './venta-pendiente';
import { usarSalidaSinConfirmar } from './usar-salida-sin-confirmar';
import { usarVentanaDeCobro } from './usar-ventana-de-cobro';
import { usarBusquedaDeProductos } from './usar-busqueda-de-productos';
import { usarCarrito } from './usar-carrito';
import { usarCatalogoDelMostrador } from './usar-catalogo-del-mostrador';
import { usarCobro } from './usar-cobro';
import { usarExistenciasDelMostrador } from './usar-existencias-del-mostrador';
import { usarMenuDelMostrador } from './usar-menu-del-mostrador';
import { admitePedido } from './ventas/condicion-de-venta';
import { usarPermisosDeVenta } from './ventas/usar-permisos-de-venta';
import { soltarLaFormaSoloAlCredito, usarPuestoDeVenta } from './usar-puesto-de-venta';
import { usarOfertasPorMonto } from './usar-ofertas-por-monto';
import { usarPreguntaDeOpciones } from './usar-pregunta-de-opciones';

/** El cobro de la venta de este puesto: caja, forma y carrito se leen en el momento de cobrar. */
function cobroDelPuesto(puesto: ReturnType<typeof usarPuestoDeVenta>, carrito: ReturnType<typeof usarCarrito>) {
  return usarCobro({
    cajaId: () => puesto.cajaId.value,
    formaId: () => puesto.formaId.value,
    esDirecta: () => puesto.esDirecta.value,
    lineas: () => carrito.lineas.value,
    totales: () => carrito.totales.value,
    pendiente: ventaPendienteDe('mostrador', duenoDe(usarSesion())),
  });
}

/** Lo que quedó sin confirmar antes de recargar vuelve a la pantalla: su caja, su forma y su carrito. */
function retomarLoPendiente(
  puesto: ReturnType<typeof usarPuestoDeVenta>,
  carrito: ReturnType<typeof usarCarrito>,
  cobro: ReturnType<typeof usarCobro>,
): void {
  const pendiente = cobro.ventaPendiente();
  if (!pendiente) return;
  puesto.cajaId.value = pendiente.cuerpo.cajaId;
  puesto.formaId.value = pendiente.cuerpo.formaId;
  carrito.lineas.value = pendiente.lineas;
}

/** El bloqueo del puesto: quien entra después no hereda la venta ni el catálogo (formas y cajas) del anterior. */
function bloqueoDelPuesto(cobro: ReturnType<typeof usarCobro>, alCambiarDeUsuario: () => void) {
  return usarBloqueoDelMostrador({ pausado: () => cobro.cobrando.value, alCambiarDeUsuario });
}

/** Deja el cobro y el carrito listos para la siguiente venta. */
const nuevaVentaDe =
  (
    cobro: ReturnType<typeof usarCobro>,
    carrito: ReturnType<typeof usarCarrito>,
    { formaId, formas, cajaId }: ReturnType<typeof usarPuestoDeVenta>,
  ) =>
  () => {
    cobro.terminar();
    carrito.vaciar();
    soltarLaFormaSoloAlCredito(formaId, { formas: formas.value, cajaId: cajaId.value });
  };

/** Lo que las ventanas del mostrador necesitan saber: si el cobro está abierto, qué línea se descuenta y los medios. */
function estadoDeVentanas(
  catalogo: ReturnType<typeof usarCatalogoDelMostrador>,
  cobro: ReturnType<typeof usarCobro>,
  esDirecta: Ref<boolean>,
) {
  const sesion = usarSesion();
  const soloEfectivo = computed(() => haySoloEfectivo(esDirecta.value, sesion.moduloActivo('bancos')));
  return {
    soloEfectivo,
    cobroAbierto: usarVentanaDeCobro(cobro.venta, cobro.yaGuardada, cobro.sinConfirmar),
    productoConDescuento: ref<string | null>(null),
    medios: computed(() => mediosDeLaVenta(mediosParaCobrar(catalogo.datos.value.medios), soloEfectivo.value)),
  };
}

/** La existencia y el menú se vuelven a leer tras cada intento de cobro y se avisa lo que quedó pendiente. */
function seguirLaExistencia(cobro: ReturnType<typeof usarCobro>, recargar: () => void): void {
  watch(cobro.cobrando, (cobrando) => !cobrando && recargar());
  watch(cobro.venta, (venta) => {
    const pendientes = venta?.lineas.filter((linea) => linea.estadoDeDescarga === 'pendiente') ?? [];
    if (pendientes.length === 0) return;
    const nombres = pendientes.map((linea) => linea.descripcion).join(', ');
    usarAvisos().info(`Venta registrada. Queda por descargar del inventario: ${nombres}.`);
  });
}

/** El aviso de existencia manda; si no hay, el del cupo del menú. */
const conCupos = (detalles: Record<string, DetalleDeLinea>, cupos: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(detalles).map(([id, detalle]) => [id, { ...detalle, aviso: detalle.aviso ?? cupos[id] ?? null }]),
  );

interface VentaDelPuesto {
  carrito: ReturnType<typeof usarCarrito>;
  cobro: ReturnType<typeof usarCobro>;
}

/** La existencia del puesto, con el menú de hoy y «Es un pedido», que la vuelve solo información. */
function existenciaDelPuesto(
  puesto: ReturnType<typeof usarPuestoDeVenta>,
  catalogo: ReturnType<typeof usarCatalogoDelMostrador>,
  { carrito, cobro }: VentaDelPuesto,
) {
  const esPedido = ref(false);
  const inscrita = computed(() => catalogo.datos.value.pideMotivoDeControl);
  const permisos = usarPermisosDeVenta({ ...puesto, inscrita });
  const puedePedir = () => admitePedido(permisos.value, 'credito') || admitePedido(permisos.value, 'contado');
  const productos = computed(() => catalogo.datos.value.productos);
  const menu = usarMenuDelMostrador(productos, carrito);
  const existencia = usarExistenciasDelMostrador(puesto.cajaId, menu.productos, { carrito, esPedido, puedePedir });
  const recargar = () => (void existencia.recargar(), void menu.recargar());
  watch(cobro.venta, (venta) => venta && (esPedido.value = false));
  seguirLaExistencia(cobro, recargar);
  return { menu, existencia, esPedido, permisos, recargar };
}

/** El carrito frente a la existencia y al menú de hoy: qué se ofrece, con qué precio y qué avisar en cada línea. */
function ofertaDelDia(
  puesto: ReturnType<typeof usarPuestoDeVenta>,
  catalogo: ReturnType<typeof usarCatalogoDelMostrador>,
  venta: VentaDelPuesto,
) {
  const delPuesto = existenciaDelPuesto(puesto, catalogo, venta);
  const { menu, existencia } = delPuesto;
  const busqueda = usarBusquedaDeProductos(existencia.ofrecidos, existencia.elegir);
  const cupos = () => avisosDeCupo(venta.carrito.lineas.value, menu.menus.value);
  return {
    ...delPuesto,
    busqueda,
    detalles: computed(() =>
      conUnidades(conCupos(existencia.detalles.value, cupos()), venta.carrito.lineas.value, {
        productos: catalogo.datos.value.productos,
        articulos: existencia.existencias.value?.articulos ?? [],
        preciosConIva: catalogo.datos.value.preciosConIva ?? false,
      }),
    ),
    visibles: computed(() => menu.visibles(busqueda.visibles.value)),
    estados: computed(() => estadosConCupo(existencia.estados.value, menu.ofertas.value)),
    porMonto: usarOfertasPorMonto(menu.productos, existencia, delPuesto.esPedido),
  };
}

/** Recargar o salir perdería la venta armada; con una sin confirmar, el carrito tampoco se vacía. */
function vaciarSinPerderla(carrito: ReturnType<typeof usarCarrito>, cobro: ReturnType<typeof usarCobro>) {
  const sinPerderla = usarSalidaSinConfirmar(
    cobro.sinConfirmar,
    () => carrito.lineas.value.length > 0 && !cobro.venta.value,
  );
  return () => sinPerderla(carrito.vaciar);
}

/** Lo que la pantalla lee del puesto y del día. */
function pantallaDe(
  puesto: ReturnType<typeof usarPuestoDeVenta>,
  catalogo: ReturnType<typeof usarCatalogoDelMostrador>,
  dia: ReturnType<typeof ofertaDelDia>,
) {
  return {
    permisos: dia.permisos,
    esPedido: dia.esPedido,
    cajas: computed(() => catalogo.datos.value.cajas),
    listo: computed(() => puesto.puedeVender.value && !catalogo.cargando.value),
  };
}

/** El título de la pantalla; la explicación dice con qué se documenta la venta. */
const encabezadoDe = (puesto: ReturnType<typeof usarPuestoDeVenta>) =>
  computed(() => ({
    ...VENTANAS_CUENTAS_POR_COBRAR.mostrador,
    ...(puesto.forma.value?.certificador && { descripcion: 'Venta con factura electrónica.' }),
  }));

/** Lo que la ventana de cobro necesita saber de la forma elegida y de los medios. */
function ajustesDelCobro(
  catalogo: ReturnType<typeof usarCatalogoDelMostrador>,
  puesto: ReturnType<typeof usarPuestoDeVenta>,
  { cobro, ventanas }: { cobro: ReturnType<typeof usarCobro>; ventanas: ReturnType<typeof estadoDeVentanas> },
) {
  return computed(() => {
    const certificador = !!puesto.forma.value?.certificador;
    const pedido = catalogo.datos.value.pideMotivoDeControl || cobro.motivoPedido.value;
    return {
      medios: ventanas.medios.value,
      soloEfectivo: ventanas.soloEfectivo.value,
      certificador,
      // Con factura electrónica la venta es formal: no hay motivo de control que pedir.
      motivoPedido: !certificador && pedido,
    };
  });
}

/** Arma el mostrador: catálogo, puesto de venta (caja, turno, forma), carrito, cobro y bloqueo por inactividad. */
export function usarMostrador() {
  const catalogo = usarCatalogoDelMostrador();
  const puesto = usarPuestoDeVenta(catalogo.datos);
  const opciones = usarPreguntaDeOpciones(() => catalogo.datos.value);
  const carrito = usarCarrito(opciones.preguntar);
  const cobro = cobroDelPuesto(puesto, carrito);
  retomarLoPendiente(puesto, carrito, cobro);
  const nuevaVenta = nuevaVentaDe(cobro, carrito, puesto);
  const dia = ofertaDelDia(puesto, catalogo, { carrito, cobro });
  // Quien entra después no hereda la venta del anterior, pero sí recupera la suya sin confirmar.
  const alCambiarDeUsuario = () => {
    nuevaVenta();
    retomarLoPendiente(puesto, carrito, cobro);
    void catalogo.cargar();
    dia.recargar();
  };

  const ventanas = estadoDeVentanas(catalogo, cobro, puesto.esDirecta);

  return {
    vaciar: vaciarSinPerderla(carrito, cobro),
    ...{ sesion: usarSesion(), catalogo, puesto, carrito, cobro, dia, nuevaVenta, opciones },
    ...{ encabezado: encabezadoDe(puesto), ajustesDelCobro: ajustesDelCobro(catalogo, puesto, { cobro, ventanas }) },
    bloqueo: bloqueoDelPuesto(cobro, alCambiarDeUsuario),
    ...ventanas,
    ...pantallaDe(puesto, catalogo, dia),
  };
}
