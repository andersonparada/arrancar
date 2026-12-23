import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiMostrador, type ExistenciasDelMostrador, type ProductoDelMostrador } from '../servicios/mostrador.api';
import { catalogoDe, estadoDeProducto, type Catalogo, type EstadoDeProducto } from './existencias-del-mostrador';
import { ajustarLotes, detallesDeLineas, problemaDeLotes } from './lineas-contra-existencia';
import type { usarCarrito } from './usar-carrito';

/** Lo que hay en la bodega de la caja elegida; se descarta la respuesta de una caja que ya no es la elegida. */
function usarLecturaDeExistencias(cajaId: Ref<string | null>) {
  const existencias = ref<ExistenciasDelMostrador | null>(null);
  const fallo = ref(false);
  let pedido = 0;

  async function recargar(): Promise<void> {
    const actual = ++pedido;
    if (!cajaId.value) return void (existencias.value = null);
    try {
      const leidas = await apiMostrador.existencias(cajaId.value);
      if (actual !== pedido) return;
      [existencias.value, fallo.value] = [leidas, false];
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
  existencias: Ref<ExistenciasDelMostrador | null>,
) {
  watch(
    [carrito.lineas, existencias],
    () => (carrito.lineas.value = ajustarLotes(carrito.lineas.value, catalogo.value, existencias.value)),
  );
  return {
    detalles: computed(() => detallesDeLineas(carrito.lineas.value, catalogo.value, existencias.value)),
    problema: computed(
      () => carrito.problema.value ?? problemaDeLotes(carrito.lineas.value, catalogo.value, existencias.value),
    ),
  };
}

/** Sumar un producto solo si se puede. @returns `false` si no se puede vender; dice por qué. */
function elegirSiSePuede(estados: Ref<ReadonlyMap<string, EstadoDeProducto>>, carrito: ReturnType<typeof usarCarrito>) {
  const avisos = usarAvisos();
  return (producto: ProductoDelMostrador): boolean => {
    const bloqueo = estados.value.get(producto.id)?.bloqueo;
    if (bloqueo) avisos.error(`«${producto.nombre}»: ${bloqueo}`);
    else carrito.agregar(producto);
    return !bloqueo;
  };
}

/**
 * La existencia en el mostrador: qué productos se ofrecen y cómo, los lotes y avisos de cada línea, y sumar un producto
 * solo si se puede.
 */
export function usarExistenciasDelMostrador(
  cajaId: Ref<string | null>,
  productos: Ref<ProductoDelMostrador[]>,
  carrito: ReturnType<typeof usarCarrito>,
) {
  const { existencias, fallo, recargar } = usarLecturaDeExistencias(cajaId);
  const catalogo = computed(() => catalogoDe(productos.value));
  const estados = computed(
    () => new Map(productos.value.map((p) => [p.id, estadoDeProducto(p, catalogo.value, existencias.value)])),
  );

  const elegir = elegirSiSePuede(estados, carrito);

  return {
    existencias,
    fallo,
    recargar,
    estados,
    elegir,
    ofrecidos: computed(() => productos.value.filter((p) => !estados.value.get(p.id)?.oculto)),
    ...usarVentaContraExistencia(carrito, catalogo, existencias),
  };
}
