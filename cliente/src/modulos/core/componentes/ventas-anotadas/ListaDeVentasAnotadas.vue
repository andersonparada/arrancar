<script setup lang="ts">
import { useId } from 'vue';
import { razonParaNoLigar, textoDeLaVenta, type VentaPorLigar } from '../../utilidades/ventas-anotadas';

/** Las ventas sin factura: una sola elección (casilla redonda) o varias. La que no se puede ligar dice por qué. */
const props = defineProps<{ ventas: VentaPorLigar[]; elegidas: string[]; varias?: boolean }>();
const emit = defineEmits<{ marcar: [ventaId: string] }>();
const grupo = useId();
const marcada = (ventaId: string) => props.elegidas.includes(ventaId);
</script>

<template>
  <ul class="space-y-2">
    <li v-for="venta in ventas" :key="venta.ventaId">
      <label
        v-if="!venta.motivo"
        class="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm"
        :class="
          marcada(venta.ventaId)
            ? 'border-campo-600 bg-campo-50 dark:bg-campo-950'
            : 'border-tierra-200 dark:border-tierra-700'
        "
      >
        <input
          :type="varias ? 'checkbox' : 'radio'"
          :name="grupo"
          :checked="marcada(venta.ventaId)"
          class="size-4 shrink-0 accent-campo-600"
          @change="emit('marcar', venta.ventaId)"
        />
        <span class="min-w-0 wrap-break-word">Venta {{ textoDeLaVenta(venta) }}</span>
      </label>
      <div v-else class="rounded-xl border border-dashed border-tierra-300 p-3 text-sm dark:border-tierra-600">
        <p class="wrap-break-word">Venta {{ textoDeLaVenta(venta) }}</p>
        <p class="font-medium text-trigo-800 dark:text-trigo-300">
          No se puede ligar: {{ razonParaNoLigar(venta.motivo) }}.
        </p>
      </div>
    </li>
  </ul>
</template>
