import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiMostrador, type ExistenciasDelMostrador, type ProductoDelMostrador } from '../servicios/mostrador.api';
import { catalogoDe, estadoDeProducto, type Catalogo, type EstadoDeProducto } from './existencias-del-mostrador';
import { ajustarLotes, problemaDeLotes } from './lineas-contra-existencia';
import { detallesDeLineas, detallesDePedido } from './lotes-en-pantalla';
import type { usarCarrito } from './usar-carrito';

/** Lo que hay en la bodega de la caja elegida; se descarta la respuesta de una caja que ya no es la elegida. */
export function usarLecturaDeExistencias(cajaId: Ref<string | null>) {
  const existencias = ref<ExistenciasDelMostrador | null>(null);
  const fallo = ref(false);
  let pedido = 0;
  const sesion = usarSesion();

  async function recargar(): Promise<void> {
    const actual = ++pedido;
    if (!cajaId.value) return void (existencias.value = null);
    try {
      const leidas = await apiMostrador.existencias(cajaId.value);
      if (actual !== pedido) return;
      [existencias.value, fallo.value] = [{ ...leidas, conCultivos: sesion.moduloActivo('cultivos') }, false];
    } catch {
      if (actual === pedido) [existencias.value, fallo.value] = [null, true];
    }
  }

  watch(cajaId, () => ((existencias.value = null), void recargar()), { immediate: true });
  return { existencias, fallo, recargar };
}

/** Lo que la venta en curso muestra de la existencia en cada línea y lo que impide cobrarla. */
function usarVentaContraExistencia(
  carrito: ReturnType<typeof usarCarrito>,
  catalogo: Ref<Catalogo>,
  { existencias, esPedido }: { existencias: Ref<ExistenciasDelMostrador | null>; esPedido: Ref<boolean> },
) {
  watch(
    [carrito.lineas, existencias],
    () => (carrito.lineas.value = ajustarLotes(carrito.lineas.value, catalogo.value, existencias.value)),
  );
  return {
    detalles: computed(() => {
      const detalles = detallesDeLineas(carrito.lineas.value, catalogo.value, existencias.value);
      return esPedido.value ? detallesDePedido(detalles) : detalles;
    }),
    // En un pedido la existencia y el lote son solo información: se revisan al entregar (§4.5).
    problema: computed(
      () =>
        carrito.problema.value ??
        (esPedido.value ? null : problemaDeLotes(carrito.lineas.value, catalogo.value, existencias.value)),
    ),
  };
}

interface ParaElegir {
  estados: Ref<ReadonlyMap<string, EstadoDeProducto>>;
  carrito: ReturnType<typeof usarCarrito>;
  esPedido: Ref<boolean>;
  puedePedir: () => boolean;
}

/** Sumar un producto solo si se puede; sin existencia ofrece tomarlo como pedido. */
function elegirSiSePuede({ estados, carrito, esPedido, puedePedir }: ParaElegir) {
  const avisos = usarAvisos();
  async function tomarComoPedido(producto: ProductoDelMostrador, bloqueo: string): Promise<void> {
    const mensaje = `«${producto.nombre}»: ${bloqueo} ¿Tomarlo como pedido, para entregarlo después?`;
    if (!(await avisos.confirmar({ mensaje, textoConfirmar: 'Tomarlo como pedido' }))) return;
    esPedido.value = true;
    carrito.agregar(producto);
  }
  return (producto: ProductoDelMostrador): boolean => {
    const estado = estados.value.get(producto.id);
    if (!estado?.bloqueo) return (carrito.agregar(producto), true);
    if (estado.admitePedido && puedePedir()) void tomarComoPedido(producto, estado.bloqueo);
    else avisos.error(`«${producto.nombre}»: ${estado.bloqueo}`);
    return false;
  };
}

/** Lo que impide cobrar el carrito si deja de ser pedido: productos que hoy no tienen existencia. */
function problemaSinPedido(
  carrito: ReturnType<typeof usarCarrito>,
  estados: Ref<ReadonlyMap<string, EstadoDeProducto>>,
) {
  return computed(() => {
    const linea = carrito.lineas.value.find((l) => estados.value.get(l.productoId)?.bloqueo);
    return linea ? `«${linea.nombre}»: ${estados.value.get(linea.productoId)!.bloqueo}` : null;
  });
}

/** Cómo se ofrece cada producto con lo que hay hoy. */
function usarEstados(
  productos: Ref<ProductoDelMostrador[]>,
  catalogo: Ref<Catalogo>,
  { existencias, esPedido }: { existencias: Ref<ExistenciasDelMostrador | null>; esPedido: Ref<boolean> },
) {
  const sesion = usarSesion();
  const estadoDe = (producto: ProductoDelMostrador) =>
    estadoDeProducto(producto, catalogo.value, {
      ...{ existencias: existencias.value, esPedido: esPedido.value },
      conRecetas: sesion.moduloActivo('produccion'),
    });
  return computed(() => new Map(productos.value.map((p) => [p.id, estadoDe(p)])));
}

/**
 * La existencia en el mostrador: qué productos se ofrecen y cómo, los lotes y avisos de cada línea, y sumar un producto
 * solo si se puede.
 */
export function usarExistenciasDelMostrador(
  cajaId: Ref<string | null>,
  productos: Ref<ProductoDelMostrador[]>,
  { carrito, esPedido, puedePedir }: Omit<ParaElegir, 'estados'>,
) {
  const { existencias, fallo, recargar } = usarLecturaDeExistencias(cajaId);
  const catalogo = computed(() => catalogoDe(productos.value));
  const estados = usarEstados(productos, catalogo, { existencias, esPedido });

  const elegir = elegirSiSePuede({ estados, carrito, esPedido, puedePedir });

  return {
    existencias,
    fallo,
    recargar,
    estados,
    elegir,
    ofrecidos: computed(() => productos.value.filter((p) => !estados.value.get(p.id)?.oculto)),
    problemaSinPedido: problemaSinPedido(carrito, estados),
    ...usarVentaContraExistencia(carrito, catalogo, { existencias, esPedido }),
  };
}
