<script setup lang="ts">
import { computed } from 'vue';
import { avisoDelDia, ligables, textoDeLaVenta, type VentasPorLigar } from '../../utilidades/ventas-anotadas';
import ListaDeVentasAnotadas from './ListaDeVentasAnotadas.vue';

/** Lo que se encontró: una venta, varias para escoger una, las que no se pueden ligar o lo vendido ese día. */
const props = defineProps<{ halladas: VentasPorLigar; elegidas: string[] }>();
const emit = defineEmits<{ marcar: [ventaId: string] }>();
const candidatas = computed(() => ligables(props.halladas.ventas));
const unica = computed(() => (props.halladas.ventas.length === 1 ? (candidatas.value[0] ?? null) : null));
</script>

<template>
  <div class="space-y-3">
    <p v-if="halladas.delDia?.cuantas" role="alert" class="text-sm text-trigo-800 dark:text-trigo-300">
      {{ avisoDelDia(halladas.delDia) }}
    </p>
    <p v-if="unica" class="rounded-xl border border-tierra-200 p-4 font-medium wrap-break-word dark:border-tierra-700">
      Venta {{ textoDeLaVenta(unica) }}
    </p>
    <ListaDeVentasAnotadas
      v-else-if="halladas.ventas.length"
      :ventas="halladas.ventas"
      :elegidas="elegidas"
      @marcar="(id) => emit('marcar', id)"
    />
    <p v-if="halladas.mas" class="text-sm text-tierra-600 dark:text-tierra-300">
      Hay {{ halladas.mas }} más con ese total: use «Elegir otras ventas».
    </p>
    <p v-if="candidatas.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Si dice que sí, no se vuelve a vender, cobrar ni sacar de bodega: a la venta solo se le anota su factura.
    </p>
    <p v-else-if="halladas.ventas.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Si la factura es de esa venta, regístrela aparte y avise a su contador para que no quede dos veces.
    </p>
  </div>
</template>
