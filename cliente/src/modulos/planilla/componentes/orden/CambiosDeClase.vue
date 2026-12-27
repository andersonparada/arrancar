<script setup lang="ts">
import { textoDelCambioDeClase } from '../../composables/embargos/correccion-de-clase';
import { usarVistaDeLaClase } from '../../composables/embargos/usar-vista-de-la-clase';

/** La ficha dice siempre que la clase se corrigió, quién lo pidió y quién lo autorizó. */
const props = defineProps<{ descuentoId: string; clase: string }>();
const { vista } = usarVistaDeLaClase(() => ({ ...props }));
</script>

<template>
  <ul v-if="vista?.cambios.length" class="space-y-1 text-sm">
    <li v-for="cambio in vista.cambios" :key="cambio.autorizadoEl">{{ textoDelCambioDeClase(cambio) }}</li>
  </ul>
</template>
