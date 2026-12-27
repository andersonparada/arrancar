<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { VentanaDeCorreccion } from '../../composables/embargos/usar-correccion-de-la-orden';

/** Una orden que se registró como de alimentos y era un embargo común. */
defineProps<{ errores: Record<string, string> }>();
const ventana = defineModel<VentanaDeCorreccion>({ required: true });
</script>

<template>
  <div class="space-y-3">
    <p class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10">
      Úsela solo si el oficio nunca habló de alimentos. La orden entera pasa a embargo común: se retiene menos.
    </p>
    <CampoTexto
      v-model="ventana.documentoDeRespaldo"
      etiqueta="Papel que demuestra el error"
      requerido
      :longitud-maxima="150"
      ayuda="Por ejemplo: «Oficio 123 del juzgado»."
      :error="errores.documentoDeRespaldo"
    />
  </div>
</template>
