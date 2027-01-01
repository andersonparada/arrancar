<script setup lang="ts">
import { useId } from 'vue';
import type { ClaseDeProducto } from '../../../servicios/lotes.api';
import { CLASES_DE_PRODUCTO } from '../../../textos';

/** Si lo agregado es un producto bueno o algo de poco valor: decide cómo se reparte el costo. */
defineProps<{ nombre: string }>();
const clase = defineModel<ClaseDeProducto>({ required: true });
const grupo = useId();
</script>

<template>
  <fieldset>
    <legend class="text-sm font-medium">¿Qué es {{ nombre }}?</legend>
    <label v-for="(texto, valor) in CLASES_DE_PRODUCTO" :key="valor" class="flex items-center gap-2 py-1.5 text-sm">
      <input v-model="clase" type="radio" :name="grupo" :value="valor" class="accent-campo-700" />
      {{ texto }}
    </label>
  </fieldset>
</template>
