<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { ayudaDelPotrero, opcionesSegunObligatorio } from '../../composables/potreros/potrero-obligatorio';
import { usarPotreroObligatorio } from '../../composables/potreros/usar-potrero-obligatorio';

/** El selector de potrero de una finca; se marca como requerido si la empresa lo pide. */
const props = defineProps<{
  etiqueta: string;
  /** Los potreros de la finca elegida, con la opción vacía primero. */
  opciones: OpcionDeRegistro[];
  hayFinca: boolean;
  error?: string;
}>();
const modelo = defineModel<string | null>({ required: true });
const obligatorio = usarPotreroObligatorio();
const opcionesParaElegir = computed(() => opcionesSegunObligatorio(props.opciones, obligatorio.value));
</script>

<template>
  <CampoSelector
    v-model="modelo"
    :etiqueta="etiqueta"
    :opciones="opcionesParaElegir"
    :requerido="obligatorio"
    :deshabilitado="!hayFinca"
    :ayuda="ayudaDelPotrero(obligatorio, hayFinca, opciones)"
    :error="error"
  />
</template>
