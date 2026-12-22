<script setup lang="ts">
import { computed, useId } from 'vue';
import type { ModuloDeConfiguracion } from '../../composables/configuracion/agrupacion-de-configuracion';
import { TEXTOS_CONFIGURACION } from '../../textos';

const props = defineProps<{
  /** Todos los módulos con variables (con el total de cada uno). */
  modulos: ModuloDeConfiguracion[];
  /** Cuántas variables coinciden con la búsqueda en cada módulo, por clave. */
  coincidencias: Record<string, number>;
  actual: string | null;
}>();
const emit = defineEmits<{ elegir: [clave: string | null] }>();
const id = useId();
const total = computed(() => Object.values(props.coincidencias).reduce((suma, n) => suma + n, 0));
const alElegir = (evento: Event) => emit('elegir', (evento.target as HTMLSelectElement).value || null);
const clasesDeOpcion = (activa: boolean) =>
  `flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition ${
    activa
      ? 'bg-campo-600 text-white'
      : 'text-tierra-700 hover:bg-tierra-100 dark:text-tierra-200 dark:hover:bg-tierra-800'
  }`;
</script>

<template>
  <nav :aria-label="TEXTOS_CONFIGURACION.modulos">
    <label :for="id" class="mb-1 block text-sm font-medium lg:hidden">{{ TEXTOS_CONFIGURACION.modulos }}</label>
    <select
      :id="id"
      class="w-full rounded-lg border border-tierra-300 bg-white px-3 py-2 text-sm dark:border-tierra-600 dark:bg-tierra-900 lg:hidden"
      :value="actual ?? ''"
      @change="alElegir"
    >
      <option value="">{{ TEXTOS_CONFIGURACION.todos }} ({{ total }})</option>
      <option
        v-for="modulo in modulos"
        :key="modulo.clave"
        :value="modulo.clave"
        :disabled="!coincidencias[modulo.clave] && actual !== modulo.clave"
      >
        {{ modulo.nombre }} ({{ coincidencias[modulo.clave] ?? 0 }})
      </option>
    </select>

    <ul class="hidden max-h-[70vh] space-y-1 overflow-y-auto lg:block">
      <li>
        <button
          type="button"
          :class="clasesDeOpcion(!actual)"
          :aria-current="!actual || undefined"
          @click="emit('elegir', null)"
        >
          <span>{{ TEXTOS_CONFIGURACION.todos }}</span>
          <span class="text-xs opacity-80">{{ total }}</span>
        </button>
      </li>
      <li v-for="modulo in modulos" :key="modulo.clave">
        <button
          type="button"
          :class="clasesDeOpcion(actual === modulo.clave)"
          :aria-current="actual === modulo.clave || undefined"
          :disabled="!coincidencias[modulo.clave] && actual !== modulo.clave"
          @click="emit('elegir', modulo.clave)"
        >
          <span>{{ modulo.nombre }}</span>
          <span class="text-xs opacity-80">{{ coincidencias[modulo.clave] ?? 0 }}</span>
        </button>
      </li>
    </ul>
  </nav>
</template>
