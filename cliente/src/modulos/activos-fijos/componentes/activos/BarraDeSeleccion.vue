<script setup lang="ts">
import { ArrowRightLeft, X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { MAXIMO_POR_BOLETA, textoDeSeleccion } from '../../composables/traslados/seleccion-de-activos';

/**
 * Seleccionar activos de la lista para trasladarlos juntos con una sola boleta. Se queda pegada abajo, después de la lista, al recorrerla
 * la lista (como las demás barras de selección, así el encabezado del celular no la tapa), con el conteo en un aviso para lectores de pantalla.
 */
defineProps<{ cantidad: number; hayActivos: boolean; todosElegidos: boolean }>();
const emit = defineEmits<{ todos: []; trasladar: []; limpiar: [] }>();
</script>

<template>
  <div
    v-if="hayActivos"
    class="sticky bottom-3 z-10 mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-white/95 shadow-lg px-3 py-2 ring-1 ring-tierra-200 backdrop-blur dark:bg-tierra-900/95 dark:ring-tierra-700"
    role="region"
    aria-label="Selección de activos"
  >
    <label class="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium">
      <input type="checkbox" class="size-5 accent-campo-600" :checked="todosElegidos" @change="emit('todos')" />
      Seleccionar todos
    </label>
    <p class="text-sm text-tierra-600 dark:text-tierra-300" role="status" aria-live="polite">
      {{ cantidad ? textoDeSeleccion(cantidad) : 'Marque activos para trasladarlos juntos.' }}
    </p>
    <p v-if="cantidad >= MAXIMO_POR_BOLETA" class="text-sm text-trigo-700 dark:text-trigo-300" role="status">
      Máximo {{ MAXIMO_POR_BOLETA }} activos por boleta: traslade estos y luego marque el resto.
    </p>
    <div v-if="cantidad" class="ml-auto flex flex-wrap gap-2">
      <BotonBase variante="fantasma" pequeno :icono="X" @click="emit('limpiar')">Quitar selección</BotonBase>
      <BotonBase pequeno :icono="ArrowRightLeft" @click="emit('trasladar')">Trasladar</BotonBase>
    </div>
  </div>
</template>
