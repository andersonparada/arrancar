<script setup lang="ts">
import { usarVistaDeLaClase } from '../../composables/embargos/usar-vista-de-la-clase';
import DetalleDelFaltante from './DetalleDelFaltante.vue';

/** Lo que faltó retener en las planillas anteriores, antes de pedir el cambio. */
const props = defineProps<{
  descuentoId: string;
  alimentosAtrasadosDesde?: string | undefined;
  indemnizacion: 'si' | 'no';
}>();
const { vista } = usarVistaDeLaClase(() => ({ ...props }));
</script>

<template>
  <DetalleDelFaltante v-if="vista" :faltante="vista.faltante" role="status" />
</template>
