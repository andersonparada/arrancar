<script setup lang="ts">
import { ShieldAlert, ShieldCheck } from 'lucide-vue-next';
import { usarAvisoDeRespaldo } from '../../composables/respaldo/usar-aviso-de-respaldo';

const { enInicio = false } = defineProps<{ enInicio?: boolean }>();

const { atrasado, alDia, detalle } = usarAvisoDeRespaldo(() => enInicio);
</script>

<template>
  <section
    v-if="atrasado"
    role="alert"
    aria-label="Aviso de respaldos"
    class="mb-6 flex items-start gap-3 rounded-xl border border-trigo-400 bg-trigo-300/20 p-4 text-sm wrap-anywhere text-tierra-800 print:hidden dark:border-trigo-500/50 dark:bg-tierra-800 dark:text-tierra-100"
  >
    <ShieldAlert class="mt-0.5 size-5 shrink-0 text-trigo-500" aria-hidden="true" />
    <div>
      <p class="font-semibold">Los respaldos no están al día.</p>
      <ul v-if="detalle.length">
        <li v-for="linea in detalle" :key="linea">{{ linea }}</li>
      </ul>
      <p v-else>Avise a soporte.</p>
    </div>
  </section>
  <p v-else-if="alDia && enInicio" class="mb-4 flex items-center gap-2 text-sm text-tierra-600 dark:text-tierra-300">
    <ShieldCheck class="size-4 text-campo-700 dark:text-campo-300" aria-hidden="true" />
    Los respaldos están al día.
  </p>
</template>
