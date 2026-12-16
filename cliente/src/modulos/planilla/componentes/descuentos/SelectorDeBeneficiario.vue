<script setup lang="ts">
import { toRef, watch } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { usarBuscadorDePersonas } from '../../composables/trabajadores/usar-buscador-de-personas';

/** A quién se le entrega lo descontado (la madre en una pensión, una cooperativa…): se busca en Terceros por nombre. Opcional. */
defineProps<{ etiqueta: string; ayuda?: string; error?: string }>();
const elegido = defineModel<string | null>({ required: true });
const { opciones, buscar, recordarElegida } = usarBuscadorDePersonas(toRef(elegido));
watch(elegido, recordarElegida);
</script>

<template>
  <div class="space-y-1">
    <CampoSelector
      v-model="elegido"
      :etiqueta="etiqueta"
      :opciones="opciones"
      busqueda-en-servidor
      :error="error"
      texto-vacio="Escriba el nombre para buscar"
      @buscar="buscar"
    />
    <p v-if="ayuda" class="text-xs text-tierra-600 dark:text-tierra-300">{{ ayuda }}</p>
  </div>
</template>
