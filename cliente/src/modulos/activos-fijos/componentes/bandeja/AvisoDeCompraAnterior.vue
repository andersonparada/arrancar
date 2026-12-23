<script setup lang="ts">
import { computed } from 'vue';
import { CalendarClock } from 'lucide-vue-next';
import { explicacionDeCompraAnterior } from '../../composables/bandeja/textos-de-bandeja';

/** Qué pasa al capitalizar una compra de antes de que la empresa empezara, sin lenguaje contable. */
const props = defineProps<{ fechaDeInicio: string | null }>();
const explicacion = computed(() => explicacionDeCompraAnterior(props.fechaDeInicio));
</script>

<template>
  <aside
    class="mb-4 flex gap-3 rounded-2xl bg-trigo-300/25 p-4 text-sm text-tierra-800 ring-1 ring-trigo-500/40 dark:bg-trigo-500/10 dark:text-tierra-100"
    aria-label="Compras anteriores al inicio de la empresa"
  >
    <CalendarClock class="mt-0.5 size-5 shrink-0 text-trigo-500" aria-hidden="true" />
    <div class="min-w-0">
      <p class="font-medium">{{ explicacion.titulo }}</p>
      <ul class="mt-1 list-disc space-y-0.5 pl-5 text-tierra-700 dark:text-tierra-300">
        <li v-for="punto in explicacion.puntos" :key="punto">{{ punto }}</li>
      </ul>
    </div>
  </aside>
</template>
