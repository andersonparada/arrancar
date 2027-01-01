<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { EdicionDeLote, FilaDeLote } from '../../composables/lotes/edicion-de-lote';
import type { CausaDePerdida } from '../../servicios/lotes.api';
import FilaDeIngrediente from './FilaDeIngrediente.vue';
import SelectorDeCausa from './SelectorDeCausa.vue';

/** Los ingredientes ya llenos, «Algo se echó a perder» siempre a la vista y «Se perdió todo» aparte. */
const props = defineProps<{
  errores: Record<string, string>;
  preguntados: string[];
  /** La materia prima de un lote de varios productos ya se pide arriba; con «Se perdió todo» también se lista. */
  omitir?: string | undefined;
  /** No hay más ingredientes que la materia prima: solo quedan los botones. */
  sinLista?: boolean;
}>();
const edicion = defineModel<EdicionDeLote>({ required: true });
const conPerdida = defineModel<boolean>('conPerdida', { required: true });

const poner = (posicion: number, fila: FilaDeLote): void => {
  edicion.value = { ...edicion.value, filas: edicion.value.filas.map((f, i) => (i === posicion ? fila : f)) };
};
const causaDeTodos = computed({
  get: () => {
    const causas = new Set(edicion.value.filas.map((fila) => fila.causa));
    return causas.size === 1 ? [...causas][0]! : null;
  },
  set: (causa: CausaDePerdida | null) =>
    (edicion.value = { ...edicion.value, filas: edicion.value.filas.map((fila) => ({ ...fila, causa })) }),
});
const visibles = computed(() =>
  edicion.value.filas
    .map((fila, posicion) => ({ fila, posicion }))
    .filter(({ fila }) => edicion.value.sePerdioTodo || fila.renglonId !== props.omitir),
);
const soloBotones = computed(() => props.sinLista && !edicion.value.sePerdioTodo);
const titulo = computed(() => {
  if (edicion.value.sePerdioTodo) return 'Lo que se perdió';
  return props.omitir ? 'Lo demás que sacó de la bodega' : 'Lo que sacó de la bodega';
});
const cambiarTodo = (sePerdioTodo: boolean): void => void (edicion.value = { ...edicion.value, sePerdioTodo });
</script>

<template>
  <section aria-labelledby="ingredientes">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="ingredientes" class="font-semibold" :class="{ 'sr-only': soloBotones }">{{ titulo }}</h2>
      <button
        v-if="!edicion.sePerdioTodo"
        type="button"
        class="rounded-lg py-1 text-sm font-medium text-campo-800 underline underline-offset-2 dark:text-campo-300"
        :aria-expanded="conPerdida"
        @click="conPerdida = !conPerdida"
      >
        Algo se echó a perder
      </button>
    </div>
    <SelectorDeCausa v-if="edicion.sePerdioTodo" v-model="causaDeTodos" etiqueta="La misma causa para todos" />
    <ul class="divide-y divide-tierra-100 dark:divide-tierra-800">
      <FilaDeIngrediente
        v-for="{ fila, posicion } in visibles"
        :key="fila.renglonId"
        :model-value="fila"
        :con-perdida="conPerdida"
        :se-perdio-todo="edicion.sePerdioTodo"
        :preguntado="preguntados.includes(fila.renglonId)"
        :error="errores[`fila-${fila.renglonId}`]"
        @update:model-value="poner(posicion, $event!)"
      />
    </ul>
    <BotonBase variante="fantasma" pequeno @click="cambiarTodo(!edicion.sePerdioTodo)">
      {{ edicion.sePerdioTodo ? 'No se perdió todo' : 'Se perdió todo' }}
    </BotonBase>
  </section>
</template>
