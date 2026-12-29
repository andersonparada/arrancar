<script setup lang="ts">
import { ingredienteQueFalta, textoDelIngrediente } from '../../composables/por-descargar/logica-por-descargar';
import type { IngredientePorDescargar } from '../../servicios/por-descargar.api';

/** Lo que lleva lo hecho al momento y lo que falta de ello en la bodega de la caja. */
defineProps<{ ingredientes: IngredientePorDescargar[]; bodega?: string | undefined }>();
</script>

<template>
  <div class="text-sm">
    <p class="font-medium">Lleva{{ bodega ? ` (de ${bodega})` : '' }}</p>
    <ul class="list-disc pl-5">
      <li
        v-for="ingrediente in ingredientes"
        :key="ingrediente.nombre"
        class="break-words"
        :class="ingredienteQueFalta(ingrediente) ? 'font-medium text-amber-800 dark:text-amber-300' : ''"
      >
        {{ textoDelIngrediente(ingrediente) }}
      </li>
    </ul>
  </div>
</template>
