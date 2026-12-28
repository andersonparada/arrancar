<script setup lang="ts">
import { ShieldAlert } from 'lucide-vue-next';
import { usarAvisosDelServidor } from '../../composables/vigilancia/usar-avisos-del-servidor';

const { enInicio = false } = defineProps<{ enInicio?: boolean }>();

const { frases, version, aQuienLlamar } = usarAvisosDelServidor(() => enInicio);
</script>

<template>
  <section
    v-if="frases.length"
    role="alert"
    aria-label="Avisos del servidor"
    class="mb-6 flex items-start gap-3 rounded-xl border border-trigo-400 bg-trigo-300/20 p-4 text-sm wrap-anywhere text-tierra-800 print:hidden dark:border-trigo-500/50 dark:bg-tierra-800 dark:text-tierra-100"
  >
    <ShieldAlert class="mt-0.5 size-5 shrink-0 text-trigo-500" aria-hidden="true" />
    <div>
      <p class="font-semibold">El servidor necesita atención.</p>
      <ul>
        <li v-for="frase in frases" :key="frase">{{ frase }}</li>
      </ul>
      <p v-if="aQuienLlamar" class="mt-1 font-medium">{{ aQuienLlamar }}</p>
    </div>
  </section>
  <p v-if="version && enInicio" class="mb-4 text-sm text-tierra-600 dark:text-tierra-300">
    Versión instalada: {{ version }}
  </p>
</template>
