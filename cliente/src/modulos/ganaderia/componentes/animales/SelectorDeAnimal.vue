<script setup lang="ts">
import { toRef, watch } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { usarBuscadorDeAnimales } from '../../composables/animales/usar-buscador-de-animales';
import type { Sexo } from '../../servicios/animales.api';

/** Elegir la madre o el padre entre los animales del hato: se escribe el arete o el nombre y se busca en el servidor. */
const props = defineProps<{ etiqueta: string; sexo: Sexo; textoActual: string; error?: string }>();
const elegido = defineModel<string | null>({ required: true });

const { opciones, buscar, recordarElegido } = usarBuscadorDeAnimales(
  props.sexo,
  toRef(elegido),
  () => props.textoActual,
);
watch(elegido, recordarElegido);
</script>

<template>
  <CampoSelector
    v-model="elegido"
    :etiqueta="etiqueta"
    :opciones="opciones"
    busqueda-en-servidor
    :error="error"
    texto-vacio="Escriba el arete para buscar"
    @buscar="buscar"
  />
</template>
