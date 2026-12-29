<script setup lang="ts">
import { computed } from 'vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { IngredientePorDescargar } from '../../servicios/por-descargar.api';

/** Los otros artículos que la receta permite en lugar de uno, con lo que hay de cada uno en la bodega. */
const props = defineProps<{ ingrediente: IngredientePorDescargar | null }>();
const emit = defineEmits<{ elegir: [articuloId: string]; cerrar: [] }>();

const opciones = computed(() =>
  [...(props.ingrediente?.alternativas ?? [])].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
);
const hay = (disponible: string | null, unidad: string | null) =>
  disponible === null ? '' : `Hay ${formatearCantidadDeInventario(disponible, unidad ?? undefined)}`;
</script>

<template>
  <VentanaModal :abierta="!!ingrediente" titulo="Usar otro ingrediente" @cerrar="emit('cerrar')">
    <p class="mb-3 text-sm">
      Toque el que se usó en lugar de <strong>{{ ingrediente?.nombre }}</strong
      >. Cambia solo esta venta; la cantidad sale de la receta.
    </p>
    <ul class="space-y-2">
      <li v-for="opcion in opciones" :key="opcion.articuloId">
        <button
          type="button"
          class="flex min-h-12 w-full flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-2 text-left text-sm ring-1 ring-tierra-200 hover:bg-tierra-100 dark:ring-tierra-700 dark:hover:bg-tierra-800"
          @click="emit('elegir', opcion.articuloId)"
        >
          <span class="min-w-0 font-medium break-words">{{ opcion.nombre }}</span>
          <span class="text-tierra-600 dark:text-tierra-300">{{ hay(opcion.disponible, opcion.unidad) }}</span>
        </button>
      </li>
    </ul>
  </VentanaModal>
</template>
