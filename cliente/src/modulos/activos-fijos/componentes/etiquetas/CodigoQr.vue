<script setup lang="ts">
import { computed } from 'vue';
import { trazoDeQr } from '../../composables/etiquetas/armado-de-etiquetas';

/** Un código QR en SVG, generado en el equipo (sin red). Siempre negro sobre blanco para que lo lea cualquier cámara. */
const props = defineProps<{ texto: string; descripcion: string }>();
const qr = computed(() => trazoDeQr(props.texto));
</script>

<template>
  <svg
    class="block size-full bg-white"
    role="img"
    :aria-label="descripcion"
    :viewBox="`-2 -2 ${qr.lado + 4} ${qr.lado + 4}`"
    shape-rendering="crispEdges"
  >
    <path :d="qr.trazo" fill="#000" />
  </svg>
</template>
