<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { EdicionDeLote } from '../../composables/lotes/edicion-de-lote';
import { cuadreDe } from '../../composables/lotes/lote-de-varios';
import { resumenDeLote } from '../../composables/lotes/resumen-de-lote';
import { salidaImposible } from '../../composables/lotes/salida-imposible';
import { textoDeExceso, textoDelCuadre } from '../../composables/lotes/textos-de-varios';
import type { HiceUnLote } from '../../composables/lotes/usar-hice-un-lote';
import CamposDeLote from './CamposDeLote.vue';

/** El formulario de «Hice un lote», con el botón de guardar siempre a la mano. */
const props = defineProps<{ lote: HiceUnLote }>();
const edicion = defineModel<EdicionDeLote>({ required: true });
const propuesta = computed(() => props.lote.propuesta.value);
const deFecha = computed(() => props.lote.errorDeFecha.value);
const errores = computed((): Record<string, string> =>
  deFecha.value ? { ...props.lote.errores.value, fecha: deFecha.value } : props.lote.errores.value,
);
const error = computed(() => props.lote.errorDePropuesta.value ?? errores.value.general);
const cuadre = computed(() => (propuesta.value?.rinde === 'varios' ? cuadreDe(edicion.value, propuesta.value) : null));
const exceso = computed(() => {
  if (cuadre.value?.forma === 'peso') return cuadre.value.exceso ? textoDeExceso(cuadre.value) : null;
  return cuadre.value ? salidaImposible(edicion.value, propuesta.value) : null;
});
const resumen = computed(() => {
  if (cuadre.value) return textoDelCuadre(cuadre.value);
  return propuesta.value ? resumenDeLote(edicion.value, propuesta.value, props.lote.opciones.value) : null;
});
</script>

<template>
  <form class="space-y-4" novalidate @submit.prevent="lote.guardar">
    <CamposDeLote
      v-model="edicion"
      :opciones="lote.opciones.value"
      :propuesta="propuesta"
      :preguntas="lote.preguntas.value"
      :errores="errores"
      @anote-mal="lote.quitarPregunta"
    />
    <div
      class="sticky bottom-0 -mx-4 space-y-2 border-t border-tierra-100 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:p-0 dark:border-tierra-800 dark:bg-tierra-900/95"
    >
      <p v-if="error" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
      <p v-else-if="exceso" class="text-sm text-red-700 dark:text-red-400" role="status">{{ exceso }}</p>
      <p v-else-if="resumen" class="text-sm font-medium" role="status">{{ resumen }}</p>
      <BotonBase tipo="submit" class="w-full sm:w-auto" :cargando="lote.enviando.value">Guardar lote</BotonBase>
    </div>
  </form>
</template>
