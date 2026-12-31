<script setup lang="ts">
import { computed, ref } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { filtrar, type OpcionDeOrigen } from '../../composables/rubros/origenes';

/** Casillas con buscador para elegir varias cuentas o conceptos. */
const props = defineProps<{ titulo: string; opciones: OpcionDeOrigen[] }>();
const marcadas = defineModel<string[]>({ required: true });
const buscado = ref('');
const visibles = computed(() => filtrar(props.opciones, buscado.value ?? ''));
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="text-sm font-semibold">{{ titulo }} ({{ marcadas.length }} elegidas)</legend>
    <p v-if="!opciones.length" class="text-sm text-tierra-500">No hay ninguna que se pueda elegir todavía.</p>
    <template v-else>
      <CampoTexto v-model="buscado" tipo="search" :etiqueta="`Buscar en ${titulo.toLowerCase()}`" />
      <ul class="max-h-48 overflow-y-auto rounded-lg ring-1 ring-tierra-200 dark:ring-tierra-700">
        <li v-for="opcion in visibles" :key="opcion.id">
          <label class="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm">
            <input
              v-model="marcadas"
              type="checkbox"
              :value="opcion.id"
              class="rounded border-tierra-300 text-campo-600"
            />
            <span class="min-w-0 wrap-break-word">{{ opcion.texto }}</span>
          </label>
        </li>
      </ul>
    </template>
  </fieldset>
</template>
