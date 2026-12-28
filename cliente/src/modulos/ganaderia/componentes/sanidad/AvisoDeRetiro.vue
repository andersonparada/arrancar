<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import {
  textoDeRetiroDeCarne,
  textoDeRetiroDeHuevos,
  textoDeRetiroDeLeche,
} from '../../composables/sanidad/textos-de-sanidad';

/** El retiro vigente en grande; cada fecha se pasa solo mientras sigue vigente. */
defineProps<{ carne: string | null; leche: string | null; huevos?: string | null }>();
</script>

<template>
  <div
    v-if="carne || leche || huevos"
    class="flex gap-3 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
    role="alert"
  >
    <TriangleAlert class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
    <div>
      <p v-if="carne"><strong>En retiro de carne.</strong> {{ textoDeRetiroDeCarne(carne) }}.</p>
      <p v-if="leche"><strong>En retiro de leche.</strong> {{ textoDeRetiroDeLeche(leche) }}.</p>
      <p v-if="huevos"><strong>En retiro de huevos.</strong> {{ textoDeRetiroDeHuevos(huevos) }}.</p>
    </div>
  </div>
</template>
