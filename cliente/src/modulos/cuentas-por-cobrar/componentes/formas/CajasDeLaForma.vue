<script setup lang="ts">
import { computed } from 'vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { alternarId } from '../../composables/formas/edicion-de-forma';
import type { ItemMarcable } from '../../composables/formas/opciones-de-forma';

/**
 * Por cada caja: si la forma se ofrece ahí (solo cuando no es para todas) y si es la que esa caja propone primero. Así el
 * cajero abre la caja y la forma que más usa ya está elegida.
 */
const props = defineProps<{ items: ItemMarcable[]; paraTodas: boolean }>();
const elegidas = defineModel<string[]>('elegidas', { required: true });
const predeterminadas = defineModel<string[]>('predeterminadas', { required: true });

const marcar = (evento: Event): boolean => (evento.target as HTMLInputElement).checked;
const columnas = computed(() => (props.paraTodas ? 'grid-cols-[1fr_auto]' : 'grid-cols-[1fr_auto_auto]'));
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="text-sm font-medium text-tierra-800 dark:text-tierra-100">Cajas</legend>
    <p class="text-xs text-tierra-600 dark:text-tierra-300">
      <template v-if="paraTodas">Se ofrece en todas las cajas. Marque en cuáles es la que se propone primero.</template>
      <template v-else>
        Marque las cajas donde se ofrece. Sin ninguna marcada, la forma no se ofrece en ninguna caja.
      </template>
    </p>
    <ul
      class="max-h-64 divide-y divide-tierra-100 overflow-y-auto rounded-lg ring-1 ring-tierra-200 dark:divide-tierra-800 dark:ring-tierra-700"
    >
      <li v-for="caja in items" :key="caja.id" class="grid items-center gap-4 px-3 py-2" :class="columnas">
        <span class="min-w-0 truncate">
          {{ caja.texto }} <InsigniaBase v-if="caja.inactivo" tono="rojo">Inactiva</InsigniaBase>
        </span>
        <label v-if="!paraTodas" class="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            class="size-5 rounded border-tierra-300 text-campo-700 focus:ring-campo-500"
            :checked="elegidas.includes(caja.id)"
            @change="elegidas = alternarId(elegidas, caja.id, marcar($event))"
          />
          Se ofrece
        </label>
        <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            class="size-5 rounded border-tierra-300 text-campo-700 focus:ring-campo-500"
            :checked="predeterminadas.includes(caja.id)"
            @change="predeterminadas = alternarId(predeterminadas, caja.id, marcar($event))"
          />
          Primera
        </label>
      </li>
    </ul>
  </fieldset>
</template>
