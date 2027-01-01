<script setup lang="ts">
import { computed } from 'vue';
import { varioDeVersion } from '../../../composables/recetas/detalles-de-receta';
import type { Version } from '../../../servicios/recetas.api';

/** De qué sale, qué sale y qué más lleva una receta que da varios productos. */
const props = defineProps<{ version: Version }>();
const datos = computed(() => varioDeVersion(props.version));
</script>

<template>
  <div class="space-y-2 text-sm">
    <p class="break-words">Para {{ datos.materia }}</p>
    <h3 class="font-medium">Lo que sale</h3>
    <ul class="divide-y divide-tierra-100 dark:divide-tierra-700">
      <li v-for="producto in datos.productos" :key="producto.id" class="py-1.5 break-words">
        <span class="font-medium">{{ producto.nombre }}</span>
        <span class="text-tierra-600 dark:text-tierra-300"> · {{ producto.texto }}</span>
      </li>
    </ul>
    <template v-if="datos.demas.length">
      <h3 class="font-medium">Lleva además</h3>
      <ul class="list-inside list-disc">
        <li v-for="renglon in datos.demas" :key="renglon.id" class="break-words">{{ renglon.texto }}</li>
      </ul>
    </template>
    <p v-if="datos.normal">Rendimiento normal anotado: {{ datos.normal }}</p>
  </div>
</template>
