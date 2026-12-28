<script setup lang="ts">
import { computed } from 'vue';
import { avisoDeCapacidad, type Ocupacion } from '../../composables/instalaciones/ocupacion';

/** En la ficha del lote: si su instalación ya pasó de lo que cabe. */
const props = defineProps<{ instalacion?: Ocupacion | null }>();
const aviso = computed(() => (props.instalacion ? avisoDeCapacidad(props.instalacion) : null));
</script>

<template>
  <p v-if="aviso" class="text-sm text-amber-700 dark:text-amber-400" role="status">{{ aviso }}</p>
</template>
