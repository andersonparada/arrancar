<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '../almacenes/sesion';
import { enlacesDePartidas, puedeVerPartidas } from '../composables/enlaces-a-partidas';
import { usarPartidasDeOrigen } from '../composables/usar-partidas-de-origen';

/** El enlace de un documento a lo que asentó, sin tener que buscarlo en la lista de partidas. */
const props = defineProps<{ origen: string; documentoId: string }>();

const partidas = usarPartidasDeOrigen(puedeVerPartidas(usarSesion()), props);
const enlaces = computed(() => enlacesDePartidas(partidas.datos.value));
</script>

<template>
  <p v-if="enlaces.length" class="flex flex-wrap gap-x-4 text-sm print:hidden">
    <RouterLink v-for="enlace in enlaces" :key="enlace.texto" :to="enlace.destino" class="font-medium underline">
      {{ enlace.texto }}
    </RouterLink>
  </p>
</template>
