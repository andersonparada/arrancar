<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import type { Senal } from '../../composables/por-facturar/senales';

/** Lo que conviene mirar de una entrada; cada señal va escrita, no solo en color. */
defineProps<{ senales: Senal[] }>();
</script>

<template>
  <ul v-if="senales.length" class="mt-1 flex flex-wrap gap-1" aria-label="Señales">
    <li v-for="senal in senales" :key="senal.texto">
      <InsigniaBase :tono="senal.tono">{{ senal.texto }}</InsigniaBase>
    </li>
  </ul>
</template>
