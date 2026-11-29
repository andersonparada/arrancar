<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { Activo } from '../../servicios/activos.api';

/** La lista de activos con casillas para elegir cuáles llevan etiqueta. */
defineProps<{ activos: Activo[]; elegidos: ReadonlySet<string> }>();
const texto = defineModel<string>('texto', { default: '' });
const emit = defineEmits<{ alternar: [id: string]; elegirVisibles: []; quitarTodos: [] }>();
</script>

<template>
  <section class="space-y-3" aria-labelledby="titulo-elegir-activos">
    <h2 id="titulo-elegir-activos" class="font-semibold">1. Elija los activos</h2>
    <CampoTexto v-model="texto" etiqueta="Buscar por código o descripción" tipo="search" sin-correccion />
    <div class="flex flex-wrap items-center gap-2">
      <BotonBase variante="secundario" @click="emit('elegirVisibles')">Elegir los que se ven</BotonBase>
      <BotonBase variante="secundario" :deshabilitado="!elegidos.size" @click="emit('quitarTodos')"
        >Quitar todos</BotonBase
      >
      <p class="text-sm text-tierra-500" aria-live="polite">{{ elegidos.size }} elegidos</p>
    </div>
    <p v-if="!activos.length" class="text-sm text-tierra-500">Ningún activo coincide con la búsqueda.</p>
    <ul
      v-else
      class="max-h-80 divide-y divide-tierra-200 overflow-y-auto rounded-xl border border-tierra-200 dark:divide-tierra-700 dark:border-tierra-700"
    >
      <li v-for="activo in activos" :key="activo.id">
        <label class="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-tierra-50 dark:hover:bg-tierra-800">
          <input
            type="checkbox"
            class="size-5 shrink-0 accent-campo-600"
            :checked="elegidos.has(activo.id)"
            @change="emit('alternar', activo.id)"
          />
          <span class="min-w-0 text-sm">
            <span class="font-medium">{{ activo.codigo }}</span>
            <span class="block truncate text-tierra-500">{{ activo.descripcion }}</span>
          </span>
        </label>
      </li>
    </ul>
  </section>
</template>
