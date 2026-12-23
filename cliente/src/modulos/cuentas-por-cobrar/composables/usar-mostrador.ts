import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { MedioDelMostrador } from '../servicios/mostrador.api';
import type { MedioParaCobrar } from './edicion-de-cobro';
import type { DetalleDeLinea } from './lineas-contra-existencia';
import { avisosDeCupo, estadosConCupo } from './menu-del-mostrador';
import { usarBloqueoDelMostrador } from './usar-bloqueo-del-mostrador';
import { usarBusquedaDeProductos } from './usar-busqueda-de-productos';
import { usarCarrito } from './usar-carrito';
import { usarCatalogoDelMostrador } from './usar-catalogo-del-mostrador';
import { usarCobro } from './usar-cobro';
import { usarExistenciasDelMostrador } from './usar-existencias-del-mostrador';
import { usarMenuDelMostrador } from './usar-menu-del-mostrador';
import { admitePedido } from './ventas/condicion-de-venta';
import { usarPermisosDeVenta } from './ventas/usar-permisos-de-venta';
import { usarPuestoDeVenta } from './usar-puesto-de-venta';

/** Los medios del catálogo tal como los usa la ventana de cobro; el cheque se reconoce por su clave de sistema. */
const mediosParaCobrar = (medios: MedioDelMostrador[]): MedioParaCobrar[] =>
  medios.map((medio) => ({ ...medio, esCheque: medio.claveDeSistema === 'cheque' }));

/** El cobro de la venta de este puesto: caja, forma y carrito se leen en el momento de cobrar. */
function cobroDelPuesto(puesto: ReturnType<typeof usarPuestoDeVenta>, carrito: ReturnType<typeof usarCarrito>) {
  return usarCobro({
    cajaId: () => puesto.cajaId.value,
    formaId: () => puesto.formaId.value,
    esDirecta: () => puesto.esDirecta.value,
    lineas: () => carrito.lineas.value,
    totales: () => carrito.totales.value,
  });
}

/** El bloqueo del puesto: quien entra después no hereda la venta ni el catálogo (formas y cajas) del anterior. */
function bloqueoDelPuesto(cobro: ReturnType<typeof usarCobro>, alCambiarDeUsuario: () => void) {
  return usarBloqueoDelMostrador({ pausado: () => cobro.cobrando.value, alCambiarDeUsuario });
}

/** Deja el cobro y el carrito listos para la siguiente venta. */
const nuevaVentaDe = (cobro: ReturnType<typeof usarCobro>, carrito: ReturnType<typeof usarCarrito>) => () => {
  cobro.terminar();
  carrito.vaciar();
};

/** Lo que las ventanas del mostrador necesitan saber: si el cobro está abierto, qué línea se descuenta y los medios. */
function estadoDeVentanas(catalogo: ReturnType<typeof usarCatalogoDelMostrador>, cobro: ReturnType<typeof usarCobro>) {
  const cobroAbierto = ref(false);
  watch(cobro.venta, (venta) => venta && (cobroAbierto.value = false));
  return {
    cobroAbierto,
    productoConDescuento: ref<string | null>(null),
    medios: computed(() => mediosParaCobrar(catalogo.datos.value.medios)),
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
  const permisos = usarPermisosDeVenta(puesto);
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
    detalles: computed(() => conCupos(existencia.detalles.value, cupos())),
    visibles: computed(() => menu.visibles(busqueda.visibles.value)),
    estados: computed(() => estadosConCupo(existencia.estados.value, menu.ofertas.value)),
  };
}

/** Arma el mostrador: catálogo, puesto de venta (caja, turno, forma), carrito, cobro y bloqueo por inactividad. */
export function usarMostrador() {
  const catalogo = usarCatalogoDelMostrador();
  const puesto = usarPuestoDeVenta(catalogo.datos);
  const carrito = usarCarrito();
  const cobro = cobroDelPuesto(puesto, carrito);
  const nuevaVenta = nuevaVentaDe(cobro, carrito);
  const alCambiarDeUsuario = () => (nuevaVenta(), void catalogo.cargar(), dia.recargar());
  const dia = ofertaDelDia(puesto, catalogo, { carrito, cobro });

  return {
    sesion: usarSesion(),
    catalogo,
    puesto,
    carrito,
    cobro,
    dia,
    bloqueo: bloqueoDelPuesto(cobro, alCambiarDeUsuario),
    ...estadoDeVentanas(catalogo, cobro),
    permisos: dia.permisos,
    esPedido: dia.esPedido,
    cajas: computed(() => catalogo.datos.value.cajas),
    listo: computed(() => puesto.puedeVender.value && !catalogo.cargando.value),
    nuevaVenta,
  };
}
