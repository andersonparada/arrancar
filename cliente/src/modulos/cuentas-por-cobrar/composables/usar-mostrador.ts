import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { MedioDelMostrador } from '../servicios/mostrador.api';
import type { MedioParaCobrar } from './edicion-de-cobro';
import { usarBloqueoDelMostrador } from './usar-bloqueo-del-mostrador';
import { usarBusquedaDeProductos } from './usar-busqueda-de-productos';
import { usarCarrito } from './usar-carrito';
import { usarCatalogoDelMostrador } from './usar-catalogo-del-mostrador';
import { usarCobro } from './usar-cobro';
import { usarExistenciasDelMostrador } from './usar-existencias-del-mostrador';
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

/** La existencia se vuelve a leer tras cada intento de cobro (vendido o rechazado) y avisa lo que quedó pendiente. */
function seguirLaExistencia(
  cobro: ReturnType<typeof usarCobro>,
  existencia: ReturnType<typeof usarExistenciasDelMostrador>,
): void {
  watch(cobro.cobrando, (cobrando) => !cobrando && void existencia.recargar());
  watch(cobro.venta, (venta) => {
    const pendientes = venta?.lineas.filter((linea) => linea.estadoDeDescarga === 'pendiente') ?? [];
    if (pendientes.length === 0) return;
    const nombres = pendientes.map((linea) => linea.descripcion).join(', ');
    usarAvisos().info(`Venta registrada. Queda por descargar del inventario: ${nombres}.`);
  });
}

/** La existencia del puesto y «Es un pedido», que la vuelve solo información. */
function existenciaDelPuesto(
  puesto: ReturnType<typeof usarPuestoDeVenta>,
  productos: Parameters<typeof usarExistenciasDelMostrador>[1],
  { carrito, cobro }: { carrito: ReturnType<typeof usarCarrito>; cobro: ReturnType<typeof usarCobro> },
) {
  const esPedido = ref(false);
  const permisos = usarPermisosDeVenta(puesto);
  const puedePedir = () => admitePedido(permisos.value, 'credito') || admitePedido(permisos.value, 'contado');
  const existencia = usarExistenciasDelMostrador(puesto.cajaId, productos, { carrito, esPedido, puedePedir });
  watch(cobro.venta, (venta) => venta && (esPedido.value = false));
  seguirLaExistencia(cobro, existencia);
  return { existencia, esPedido, permisos };
}

/** Arma el mostrador: catálogo, puesto de venta (caja, turno, forma), carrito, cobro y bloqueo por inactividad. */
export function usarMostrador() {
  const catalogo = usarCatalogoDelMostrador();
  const puesto = usarPuestoDeVenta(catalogo.datos);
  const carrito = usarCarrito();
  const productos = computed(() => catalogo.datos.value.productos);
  const cobro = cobroDelPuesto(puesto, carrito);
  const nuevaVenta = nuevaVentaDe(cobro, carrito);
  const alCambiarDeUsuario = () => (nuevaVenta(), void catalogo.cargar(), void existencia.recargar());
  const { existencia, esPedido, permisos } = existenciaDelPuesto(puesto, productos, { carrito, cobro });

  return {
    sesion: usarSesion(),
    catalogo,
    puesto,
    carrito,
    cobro,
    existencia,
    busqueda: usarBusquedaDeProductos(existencia.ofrecidos, existencia.elegir),
    bloqueo: bloqueoDelPuesto(cobro, alCambiarDeUsuario),
    ...estadoDeVentanas(catalogo, cobro),
    permisos,
    esPedido,
    nuevaVenta,
  };
}
