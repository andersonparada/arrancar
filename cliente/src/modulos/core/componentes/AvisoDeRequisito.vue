<script setup lang="ts">
import { computed } from 'vue';
import { ArrowRight, Info } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { esRutaInterna } from '../ayuda/ayuda-de-pantalla';
import FraseDeQuien from './FraseDeQuien.vue';

/**
 * Avisa que falta algo antes de seguir y lleva a resolverlo. `ruta` es siempre interna; si no lo es, o el
 * usuario no puede abrirla (el composable no la pasa), se dice a quién pedirlo con `quienLoHace`.
 */
const props = defineProps<{
  mensaje: string;
  ruta?: string;
  textoDelEnlace?: string;
  quienLoHace?: 'cuenta' | 'soporte';
}>();

const rutaSegura = computed(() => (esRutaInterna(props.ruta) ? props.ruta : null));
</script>

<template>
  <div
    role="note"
    class="flex items-start gap-3 rounded-xl border border-trigo-400 bg-trigo-300/20 p-4 text-sm text-tierra-800 dark:border-trigo-500/50 dark:bg-tierra-800 dark:text-tierra-100"
  >
    <Info class="mt-0.5 size-5 shrink-0 text-trigo-500" aria-hidden="true" />
    <div class="min-w-0">
      <p>{{ mensaje }}</p>
      <RouterLink
        v-if="rutaSegura"
        :to="rutaSegura"
        class="mt-2 inline-flex items-center gap-1.5 font-medium text-campo-800 underline-offset-2 hover:underline dark:text-campo-300"
      >
        {{ textoDelEnlace ?? 'Ir allí' }}
        <ArrowRight class="size-4" aria-hidden="true" />
      </RouterLink>
      <p v-else-if="quienLoHace" class="mt-1 text-tierra-700 dark:text-tierra-300">
        <FraseDeQuien :quien="quienLoHace" />
      </p>
    </div>
  </div>
</template>
