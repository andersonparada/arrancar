<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { pasaAAlimentos } from '../../composables/embargos/correccion-de-clase';
import type { VentanaDeCorreccion } from '../../composables/embargos/usar-correccion-de-la-orden';
import CamposDeSiEraAlimentos from './CamposDeSiEraAlimentos.vue';

/** La orden se registró con la otra clase: alimentos que eran un embargo común, o al revés. */
defineProps<{ errores: Record<string, string> }>();
const ventana = defineModel<VentanaDeCorreccion>({ required: true });
</script>

<template>
  <div class="space-y-3">
    <CamposDeSiEraAlimentos v-if="pasaAAlimentos(ventana.descuento)" v-model="ventana" :errores="errores" />
    <p v-else class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10">
      Úsela solo si el oficio nunca habló de alimentos. La orden entera pasa a embargo común: se retiene menos.
    </p>
    <CampoTexto
      v-if="!pasaAAlimentos(ventana.descuento) || ventana.quePaso === 'siempre'"
      v-model="ventana.documentoDeRespaldo"
      etiqueta="Papel que demuestra el error"
      requerido
      :longitud-maxima="150"
      ayuda="Por ejemplo: «Oficio 123 del juzgado»."
      :error="errores.documentoDeRespaldo"
    />
  </div>
</template>
