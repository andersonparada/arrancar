import { computed, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCompras, type Compra } from '../../servicios/compras.api';
import { usarLineasDelLibro } from './usar-lineas-del-libro';

const SIN_COMPRAS: Compra[] = [];

/**
 * Las compras de ganado que hay que comprobar en la contabilidad, con la ligadura de la factura en la misma fila. Solo
 * con la contabilidad y las facturas de compra encendidas: sin ellas no hay qué comprobar ni qué ligar.
 */
export function usarComprasSinFactura() {
  const sesion = usarSesion();
  const visible = computed(
    () =>
      sesion.puede('ganaderia.compras.ver') &&
      sesion.moduloActivo('contabilidad') &&
      sesion.moduloActivo('libro-de-compras'),
  );
  const compras = usarCarga(
    () => (visible.value ? apiCompras.listar({ sinFactura: true }) : Promise.resolve(SIN_COMPRAS)),
    SIN_COMPRAS,
    'No se pudieron cargar las compras sin factura.',
  );
  const elegida = ref<Compra | null>(null);
  const lineas = usarLineasDelLibro(() => elegida.value, compras.cargar);

  function ligarFactura(compra: Compra): void {
    elegida.value = compra;
    void lineas.abrir();
  }

  return { visible, compras: compras.datos, lineas, ligarFactura };
}
