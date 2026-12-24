<script setup lang="ts">
import { toRef, watch } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { usarBuscadorDePersonas } from '../../composables/trabajadores/usar-buscador-de-personas';

/** A quién se le entrega lo descontado (la madre en una pensión, un banco, un sindicato…): se busca en Terceros. */
defineProps<{ etiqueta: string; ayuda?: string; error?: string }>();
const elegido = defineModel<string | null>({ required: true });
const { opciones, aviso, buscar, recordarElegida } = usarBuscadorDePersonas(toRef(elegido), { conEmpresas: true });
watch(elegido, recordarElegida);
</script>

<template>
  <div class="space-y-1">
    <CampoSelector
      v-model="elegido"
      :etiqueta="etiqueta"
      :opciones="opciones"
      requerido
      busqueda-en-servidor
      :aviso-en-lista="aviso"
      :error="error"
      texto-vacio="Escriba el nombre para buscar"
      @buscar="buscar"
    />
    <p v-if="ayuda" class="text-xs text-tierra-600 dark:text-tierra-300">{{ ayuda }}</p>
  </div>
</template>
