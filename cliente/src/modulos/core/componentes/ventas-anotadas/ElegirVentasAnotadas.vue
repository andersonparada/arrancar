<script setup lang="ts">
import { computed } from 'vue';
import { Inbox } from 'lucide-vue-next';
import EstadoVacio from '../EstadoVacio.vue';
import {
  AVISO_DE_MEZCLA,
  mezclaFiadasYContado,
  montoDe,
  sumaElegida,
  type FacturaQuePregunta,
  type VentasPorLigar,
} from '../../utilidades/ventas-anotadas';
import ListaDeVentasAnotadas from './ListaDeVentasAnotadas.vue';

/** Varias ventas en una factura: casillas y cuánto llevan de lo que dice la factura. */
const props = defineProps<{ halladas: VentasPorLigar; elegidas: string[]; factura: FacturaQuePregunta }>();
const emit = defineEmits<{ marcar: [ventaId: string] }>();
const suma = computed(() => sumaElegida(props.halladas.ventas, props.elegidas));
const mezcla = computed(() => mezclaFiadasYContado(props.halladas.ventas, props.elegidas));
const deOtraCaja = computed(() =>
  props.halladas.enOtraCaja === 1 ? '1 venta más de una caja' : `${props.halladas.enOtraCaja} ventas más de cajas`,
);
</script>

<template>
  <div class="space-y-3">
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Marque las que cubre la factura: del mismo cliente y la misma caja, y todas fiadas o todas de contado. Sin
      cliente, una sola.
    </p>
    <EstadoVacio v-if="!halladas.ventas.length" :icono="Inbox" titulo="No hay ventas sin factura para elegir" />
    <ListaDeVentasAnotadas
      v-else
      varias
      :ventas="halladas.ventas"
      :elegidas="elegidas"
      @marcar="(id) => emit('marcar', id)"
    />
    <p v-if="halladas.mas" class="text-sm text-tierra-600 dark:text-tierra-300">
      Hay más ventas, las más antiguas, que no se muestran. Si la factura es de una de ellas, avise a su contador.
    </p>
    <p v-if="halladas.enOtraCaja" class="text-sm text-tierra-600 dark:text-tierra-300">
      Hay {{ deOtraCaja }} que usted no ve.
    </p>
    <p v-if="mezcla" role="alert" class="text-sm font-medium text-trigo-800 dark:text-trigo-300">
      {{ AVISO_DE_MEZCLA }}
    </p>
    <p
      role="status"
      class="sticky -bottom-4 border-t border-tierra-100 bg-white py-2 text-sm font-semibold dark:border-tierra-800 dark:bg-tierra-900"
    >
      Suma {{ montoDe(suma) }} de {{ montoDe(factura.totalCentavos) }}
      <span v-if="suma === factura.totalCentavos" class="text-campo-700 dark:text-campo-300">(cuadra)</span>
    </p>
  </div>
</template>
