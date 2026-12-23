<script setup lang="ts">
import { computed } from 'vue';
import { Check, Plus } from 'lucide-vue-next';
import type { RenglonEnEdicion } from '../../composables/dia/edicion-del-dia';
import { malEscrito } from '../../composables/dia/numeros-del-dia';
import type { FormaDeLaPantalla, ModoDeCantidad } from '../../servicios/dias-de-cuadrilla.tipos';

/** Una persona dentro de una labor, con su casilla solo cuando hay algo que escribir por ella. */
const props = defineProps<{
  nombre: string;
  otras: string;
  renglon: RenglonEnEdicion | null;
  forma: FormaDeLaPantalla;
  modo: ModoDeCantidad;
  aviso?: string | null;
}>();
const emit = defineEmits<{
  tocar: [];
  escribir: [campo: 'cantidad' | 'horas', valor: string];
  siguiente: [casilla: HTMLElement];
}>();
const escribir = (evento: Event) => emit('escribir', campo.value!, (evento.target as HTMLInputElement).value);

const campo = computed(() => {
  if (props.forma.forma === 'hora') return 'horas' as const;
  return props.forma.forma === 'destajo' && props.modo === 'por_persona' ? ('cantidad' as const) : null;
});
const que = computed(() => (campo.value === 'horas' ? 'Horas' : (props.forma.unidad ?? 'Cantidad')));
</script>

<template>
  <li class="flex flex-wrap items-center gap-2">
    <button
      type="button"
      class="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left ring-1 focus-visible:outline-2 focus-visible:outline-campo-500"
      :class="renglon ? 'bg-campo-50 ring-campo-600 dark:bg-campo-900/40' : 'ring-tierra-200 dark:ring-tierra-700'"
      :aria-pressed="!!renglon"
      @click="$emit('tocar')"
    >
      <component :is="renglon ? Check : Plus" class="size-4 shrink-0" aria-hidden="true" />
      <span class="min-w-0">
        <span class="block truncate text-sm font-medium">{{ nombre }}</span>
        <span v-if="otras" class="block truncate text-xs text-tierra-600 dark:text-tierra-300">{{ otras }}</span>
      </span>
    </button>
    <input
      v-if="renglon && campo"
      :value="renglon[campo]"
      inputmode="decimal"
      enterkeyhint="next"
      :aria-label="`${que} de ${nombre}`"
      :placeholder="que"
      :aria-invalid="malEscrito(renglon[campo])"
      class="h-11 w-24 shrink-0 rounded-lg border-0 bg-white text-right text-base ring-1 ring-tierra-300 focus:ring-2 focus:ring-campo-500 aria-invalid:ring-red-500 dark:bg-tierra-800 dark:ring-tierra-600"
      @input="escribir"
      @keydown.enter.prevent="$emit('siguiente', $event.target as HTMLElement)"
    />
    <p v-if="aviso" class="w-full rounded-lg bg-trigo-300/40 p-2 text-xs dark:bg-trigo-500/20">{{ aviso }}</p>
  </li>
</template>
