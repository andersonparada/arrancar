import { computed, ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import type { MedioDelMostrador } from '../servicios/mostrador.api';
import type { MedioParaCobrar } from './edicion-de-cobro';
import { usarBloqueoDelMostrador } from './usar-bloqueo-del-mostrador';
import { usarBusquedaDeProductos } from './usar-busqueda-de-productos';
import { usarCarrito } from './usar-carrito';
import { usarCatalogoDelMostrador } from './usar-catalogo-del-mostrador';
import { usarCobro } from './usar-cobro';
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

/** Arma el mostrador: catálogo, puesto de venta (caja, turno, forma), carrito, cobro y bloqueo por inactividad. */
export function usarMostrador() {
  const catalogo = usarCatalogoDelMostrador();
  const puesto = usarPuestoDeVenta(catalogo.datos);
  const carrito = usarCarrito();
  const productos = computed(() => catalogo.datos.value.productos);
  const cobro = cobroDelPuesto(puesto, carrito);
  const nuevaVenta = nuevaVentaDe(cobro, carrito);
  const alCambiarDeUsuario = () => (nuevaVenta(), void catalogo.cargar());

  return {
    sesion: usarSesion(),
    catalogo,
    puesto,
    carrito,
    cobro,
    busqueda: usarBusquedaDeProductos(productos, carrito.agregar),
    bloqueo: bloqueoDelPuesto(cobro, alCambiarDeUsuario),
    ...estadoDeVentanas(catalogo, cobro),
    montoAutorizado: montoAutorizadoDe(cobro, carrito),
    nuevaVenta,
  };
}
