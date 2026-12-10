<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { nombreDeCategoria } from '../../composables/animales/textos-de-animales';
import type { AnimalDelLote } from '../../servicios/lotes.api';

/** Los animales que están hoy en el lote; con `marcable`, se marcan para sacarlos juntos. */
const props = defineProps<{ animales: AnimalDelLote[]; marcable: boolean }>();
const marcados = defineModel<string[]>({ required: true });

const todos = computed(() => props.animales.length > 0 && marcados.value.length === props.animales.length);
const alternarTodos = () => (marcados.value = todos.value ? [] : props.animales.map((animal) => animal.id));
</script>

<template>
  <TarjetaBase>
    <div class="mb-2 flex items-center justify-between gap-2">
      <h2 class="font-semibold">Animales del lote ({{ animales.length }})</h2>
      <label v-if="marcable && animales.length" class="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" class="size-5 accent-campo-600" :checked="todos" @change="alternarTodos" />
        Marcar todos
      </label>
    </div>
    <p v-if="!animales.length" class="py-4 text-center text-sm text-tierra-500">
      Este lote no tiene animales todavía. Use «Agregar animales».
    </p>
    <ul v-else class="divide-y divide-tierra-200 dark:divide-tierra-700">
      <li v-for="animal in animales" :key="animal.id" class="flex min-h-12 items-center gap-3 py-1.5">
        <input
          v-if="marcable"
          v-model="marcados"
          type="checkbox"
          class="size-5 shrink-0 accent-campo-600"
          :value="animal.id"
          :aria-label="`Marcar a ${animal.arete ?? animal.nombre ?? 'animal sin arete'}`"
        />
        <RouterLink
          :to="{ name: 'ganaderia.animales.ficha', params: { animalId: animal.id } }"
          class="min-w-0 flex-1 rounded focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
        >
          <span class="block truncate font-medium">{{ animal.arete ?? animal.nombre ?? 'Sin arete' }}</span>
          <span class="block truncate text-xs text-tierra-500">
            {{ nombreDeCategoria(animal.categoria) }} · en el lote desde {{ formatearFecha(animal.desde) }}
          </span>
        </RouterLink>
      </li>
    </ul>
  </TarjetaBase>
</template>
