import { computed, type Ref } from 'vue';
import type { ProductoDelMostrador } from '../servicios/mostrador.api';
import type { usarExistenciasDelMostrador } from './usar-existencias-del-mostrador';
import { ofertasPorMonto } from './venta-por-monto';

/** Lo que hoy se puede vender por monto en el puesto, al día con la existencia, el menú y «Es un pedido». */
export function usarOfertasPorMonto(
  productos: Ref<ProductoDelMostrador[]>,
  { existencias, estados }: ReturnType<typeof usarExistenciasDelMostrador>,
  esPedido: Ref<boolean>,
) {
  return computed(() =>
    ofertasPorMonto(productos.value, {
      existencias: existencias.value,
      estados: estados.value,
      esPedido: esPedido.value,
    }),
  );
}
