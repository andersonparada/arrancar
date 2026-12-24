<script setup lang="ts">
import type { DiaDeLaTira } from '../../composables/dia/semana-del-dia';

/** La semana de un vistazo: lleno, a medias (con pendientes) o vacío. Tocar un día lo abre. */
defineProps<{ dias: DiaDeLaTira[]; bloqueada?: boolean }>();
defineEmits<{ elegir: [fecha: string] }>();
// La forma del símbolo cambia además del color.
const SIMBOLOS = { completo: '●', pendiente: '◐', vacio: '○' } as const;
</script>

<template>
  <nav aria-label="Días de la semana">
    <ul class="grid grid-cols-7 gap-1">
      <li v-for="dia in dias" :key="dia.fecha">
        <button
          type="button"
          class="flex min-h-12 w-full flex-col items-center justify-center rounded-lg text-xs ring-1 focus-visible:outline-2 focus-visible:outline-campo-500 disabled:opacity-60"
          :class="
            dia.actual
              ? 'bg-campo-100 font-semibold ring-campo-700 dark:bg-campo-900/60'
              : 'ring-tierra-200 dark:ring-tierra-700'
          "
          :aria-label="dia.etiqueta"
          :aria-current="dia.actual ? 'date' : undefined"
          :disabled="bloqueada"
          @click="$emit('elegir', dia.fecha)"
        >
          <span aria-hidden="true">{{ dia.letra }} {{ dia.numero }}</span>
          <span aria-hidden="true">{{ SIMBOLOS[dia.estado] }}</span>
        </button>
      </li>
    </ul>
  </nav>
</template>
