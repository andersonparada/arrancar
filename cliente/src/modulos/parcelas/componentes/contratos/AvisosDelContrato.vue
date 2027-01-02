<script setup lang="ts">
import { Info, TriangleAlert } from 'lucide-vue-next';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';

/**
 * Lo que el servidor avisa del contrato (nunca bloquea) y las notas fijas de la ficha. Los avisos se ven primero y con
 * color; las notas legales van al pie, plegadas, para el contador.
 */
defineProps<{ avisos: string[]; notas: string[] }>();
</script>

<template>
  <div class="space-y-3">
    <ul v-if="avisos.length" class="space-y-2" aria-label="Avisos del contrato">
      <li
        v-for="aviso in avisos"
        :key="aviso"
        class="flex items-start gap-2 rounded-xl bg-trigo-300/30 p-3 text-sm text-tierra-900 dark:bg-trigo-500/15 dark:text-trigo-300"
        role="status"
      >
        <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{{ aviso }}</span>
      </li>
    </ul>
    <TarjetaBase v-if="notas.length">
      <details>
        <summary class="cursor-pointer text-sm font-semibold">
          <Info class="mr-1 inline size-4 align-text-bottom" aria-hidden="true" />
          Para su contador
        </summary>
        <ul class="mt-2 list-disc space-y-2 pl-5 text-xs text-tierra-600 dark:text-tierra-300">
          <li v-for="nota in notas" :key="nota">{{ nota }}</li>
        </ul>
      </details>
    </TarjetaBase>
  </div>
</template>
