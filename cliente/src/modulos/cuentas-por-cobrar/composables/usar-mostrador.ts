import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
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

/** El monto que el encargado autoriza: el descuento total o, en la venta directa, el total de la venta. */
function montoAutorizadoDe(cobro: ReturnType<typeof usarCobro>, carrito: ReturnType<typeof usarCarrito>) {
  return computed(() => {
    const { descuento, total } = carrito.totales.value;
    return centavosATexto(cobro.autorizacionPedida.value === 'descuento' ? descuento : total);
  });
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

/** El carrito frente a la existencia y al menú de hoy: qué se ofrece, con qué precio y qué avisar en cada línea. */
function ofertaDelDia(
  cajaId: Parameters<typeof usarExistenciasDelMostrador>[0],
  catalogo: ReturnType<typeof usarCatalogoDelMostrador>,
  carrito: ReturnType<typeof usarCarrito>,
) {
  const menu = usarMenuDelMostrador(
    computed(() => catalogo.datos.value.productos),
    carrito,
  );
  const existencia = usarExistenciasDelMostrador(cajaId, menu.productos, carrito);
  const busqueda = usarBusquedaDeProductos(existencia.ofrecidos, existencia.elegir);
  return {
    menu,
    existencia,
    busqueda,
    detalles: computed(() => conCupos(existencia.detalles.value, avisosDeCupo(carrito.lineas.value, menu.menus.value))),
    visibles: computed(() => menu.visibles(busqueda.visibles.value)),
    estados: computed(() => estadosConCupo(existencia.estados.value, menu.ofertas.value)),
    recargar: () => (void existencia.recargar(), void menu.recargar()),
  };
}

/** Arma el mostrador: catálogo, puesto de venta (caja, turno, forma), carrito, cobro y bloqueo por inactividad. */
export function usarMostrador() {
  const catalogo = usarCatalogoDelMostrador();
  const puesto = usarPuestoDeVenta(catalogo.datos);
  const carrito = usarCarrito();
  const cobro = cobroDelPuesto(puesto, carrito);
  const nuevaVenta = nuevaVentaDe(cobro, carrito);
  const dia = ofertaDelDia(puesto.cajaId, catalogo, carrito);
  const alCambiarDeUsuario = () => (nuevaVenta(), void catalogo.cargar(), dia.recargar());
  seguirLaExistencia(cobro, dia.recargar);

  return {
    sesion: usarSesion(),
    catalogo,
    puesto,
    carrito,
    cobro,
    dia,
    bloqueo: bloqueoDelPuesto(cobro, alCambiarDeUsuario),
    ...estadoDeVentanas(catalogo, cobro),
    montoAutorizado: montoAutorizadoDe(cobro, carrito),
    nuevaVenta,
  };
}
