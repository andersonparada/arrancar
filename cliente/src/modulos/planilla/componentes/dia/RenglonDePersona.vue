<script setup lang="ts">
import CasillaDeNumero from '@/modulos/core/componentes/CasillaDeNumero.vue';
import { computed } from 'vue';
import { Check, Plus } from 'lucide-vue-next';
import type { RenglonEnEdicion } from '../../composables/dia/edicion-del-dia';
import { errorDeLaCasilla, malEscrito } from '../../composables/dia/numeros-del-dia';
import type { FormaDeLaPantalla, ModoDeCantidad } from '../../servicios/dias-de-cuadrilla.tipos';

/** Una persona dentro de una labor, con su casilla solo cuando hay algo que escribir por ella. */
const props = defineProps<{
  /** La persona, para llevar hasta su casilla. */
  persona?: string;
  nombre: string;
  otras: string;
  renglon: RenglonEnEdicion | null;
  forma: FormaDeLaPantalla;
  modo: ModoDeCantidad;
  aviso?: string | null;
  /** Ya está en una planilla: no se pone ni se quita. */
  candado?: string | null;
  /** Las partes del día que se le pueden dar en esta labor; vacío si no hay nada que partir. */
  partes?: readonly { parte: number; texto: string }[];
}>();
const emit = defineEmits<{
  tocar: [];
  escribir: [campo: 'cantidad' | 'horas', valor: string];
  siguiente: [casilla: HTMLElement];
  parte: [valor: number | null];
}>();
const escribir = (texto: string) => emit('escribir', campo.value!, texto);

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
      :disabled="!!candado"
      @click="$emit('tocar')"
    >
      <component :is="renglon ? Check : Plus" class="size-4 shrink-0" aria-hidden="true" />
      <span class="min-w-0">
        <span class="block text-sm font-medium break-words">{{ nombre }}</span>
        <span v-if="candado" class="block text-xs">{{ candado }}</span>
        <span v-if="otras" class="block text-xs break-words text-tierra-600 dark:text-tierra-300">{{ otras }}</span>
      </span>
    </button>
    <CasillaDeNumero
      v-if="renglon && campo"
      :valor="renglon[campo]"
      :data-persona="persona"
      enterkeyhint="next"
      :etiqueta="`${que} de ${nombre}`"
      :placeholder="que"
      :aria-invalid="malEscrito(renglon[campo])"
      :revisar="errorDeLaCasilla"
      :disabled="!!candado"
      class="h-11 w-24 shrink-0 rounded-lg border-0 bg-white pr-3 text-right text-base ring-1 ring-tierra-300 focus:ring-2 focus:ring-campo-500 aria-invalid:ring-red-500 dark:bg-tierra-800 dark:ring-tierra-600"
      @escribir="escribir"
      @keydown.enter.prevent="$emit('siguiente', $event.target as HTMLElement)"
    />
    <div
      v-if="renglon && partes?.length"
      role="group"
      :aria-label="`Parte del día de ${nombre}`"
      class="flex w-full gap-1"
    >
      <button
        v-for="opcion in partes"
        :key="opcion.parte"
        type="button"
        class="min-h-9 rounded-lg px-2 text-xs ring-1 focus-visible:outline-2 focus-visible:outline-campo-500"
        :class="
          renglon.parte === opcion.parte
            ? 'bg-campo-700 text-white ring-campo-700'
            : 'ring-tierra-300 dark:ring-tierra-600'
        "
        :aria-pressed="renglon.parte === opcion.parte"
        @click="$emit('parte', renglon.parte === opcion.parte ? null : opcion.parte)"
      >
        {{ opcion.texto }}
      </button>
    </div>
    <p v-if="aviso" class="w-full rounded-lg bg-trigo-300/40 p-2 text-xs dark:bg-trigo-500/20">{{ aviso }}</p>
  </li>
</template>
