<script setup lang="ts">
import { computed } from 'vue';
import { faltanteDeLaFicha, textoDelCambioDeClase } from '../../composables/embargos/correccion-de-clase';
import { usarVistaDeLaClase } from '../../composables/embargos/usar-vista-de-la-clase';
import DetalleDelFaltante from '../embargos/DetalleDelFaltante.vue';

/** La ficha dice siempre que la clase se corrigió, quién lo pidió y quién lo autorizó, y lo que faltó retener antes. */
const props = defineProps<{ descuentoId: string; clase: string }>();
const { vista } = usarVistaDeLaClase(() => ({ ...props }));
const faltante = computed(() => (vista.value ? faltanteDeLaFicha(vista.value, props.clase) : null));
</script>

<template>
  <div v-if="vista?.cambios.length" class="space-y-2 text-sm">
    <ul class="space-y-1">
      <li v-for="cambio in vista.cambios" :key="cambio.autorizadoEl">{{ textoDelCambioDeClase(cambio) }}</li>
    </ul>
    <DetalleDelFaltante v-if="faltante" :faltante="faltante" />
  </div>
</template>
