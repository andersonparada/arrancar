<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { alternarId } from '../../composables/formas/edicion-de-forma';
import type { ItemMarcable } from '../../composables/formas/opciones-de-forma';

/** Una lista de casillas para elegir varios (cajas, usuarios), con «marcar todas» y cuántas van marcadas. */
const props = defineProps<{ titulo: string; items: ItemMarcable[]; vacio: string }>();
const marcados = defineModel<string[]>({ required: true });

const todasMarcadas = computed(() => props.items.every((item) => marcados.value.includes(item.id)));

function marcarTodas(marcar: boolean): void {
  marcados.value = marcar ? props.items.map((item) => item.id) : [];
}
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="text-sm font-medium text-tierra-800 dark:text-tierra-100">{{ titulo }}</legend>
    <p v-if="!items.length" class="text-sm text-tierra-600 dark:text-tierra-300">{{ vacio }}</p>
    <template v-else>
      <div class="flex items-center justify-between gap-2">
        <p class="text-sm text-tierra-600 dark:text-tierra-300" aria-live="polite">
          {{ marcados.length }} de {{ items.length }} marcad{{ items.length === 1 ? 'a' : 'as' }}
        </p>
        <BotonBase variante="fantasma" pequeno @click="marcarTodas(!todasMarcadas)">
          {{ todasMarcadas ? 'Quitar todas' : 'Marcar todas' }}
        </BotonBase>
      </div>
      <ul
        class="max-h-64 divide-y divide-tierra-100 overflow-y-auto rounded-lg ring-1 ring-tierra-200 dark:divide-tierra-800 dark:ring-tierra-700"
      >
        <li v-for="item in items" :key="item.id">
          <label class="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2">
            <input
              type="checkbox"
              class="size-5 rounded border-tierra-300 text-campo-700 focus:ring-campo-500"
              :checked="marcados.includes(item.id)"
              @change="marcados = alternarId(marcados, item.id, ($event.target as HTMLInputElement).checked)"
            />
            <span class="min-w-0 flex-1">
              <span class="block truncate">{{ item.texto }}</span>
              <span v-if="item.ayuda" class="block truncate text-xs text-tierra-500">{{ item.ayuda }}</span>
            </span>
            <InsigniaBase v-if="item.inactivo" tono="rojo">Inactivo</InsigniaBase>
          </label>
        </li>
      </ul>
    </template>
  </fieldset>
</template>
