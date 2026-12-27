<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { Plus, X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { FilaDeAnimalComprado } from '../../composables/salidas/edicion-de-compra';
import type { Sexo } from '../../servicios/animales.api';

/**
 * Los animales que entran por la compra, uno por fila: arete (y nombre, en caballos, burros y mulas) y sexo. Con Enter en el arete se abre otra fila del mismo
 * sexo, para escribir una tanda sin soltar el teclado; «Agregar varios» abre de golpe las que hagan falta.
 * Con nombre, en el celular la fila se parte en dos renglones: arete y nombre arriba, sexo y quitar abajo.
 */
defineProps<{ error?: string; conNombre: boolean }>();
const emit = defineEmits<{ agregar: [cantidad: number, sexo: Sexo]; quitar: [clave: number] }>();
const filas = defineModel<FilaDeAnimalComprado[]>({ required: true });

const cantidad = ref('5');
const sexoDeLasNuevas = ref<Sexo>('hembra');
const lista = ref<HTMLElement | null>(null);
const SEXOS: { valor: Sexo; texto: string }[] = [
  { valor: 'hembra', texto: 'Hembra' },
  { valor: 'macho', texto: 'Macho' },
];

async function otraFila(sexo: Sexo): Promise<void> {
  emit('agregar', 1, sexo);
  await nextTick();
  lista.value?.querySelector<HTMLInputElement>('li:last-child input')?.focus();
}
const agregarVarias = () => emit('agregar', Number(cantidad.value) || 0, sexoDeLasNuevas.value);
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-end gap-2">
      <div class="w-24">
        <CampoTexto v-model="cantidad" etiqueta="Cuántos" modo-de-entrada="numeric" sin-correccion />
      </div>
      <fieldset class="flex gap-1.5" aria-label="Sexo de los que se agregan">
        <label
          v-for="opcion in SEXOS"
          :key="opcion.valor"
          class="flex min-h-11 cursor-pointer items-center rounded-xl px-3 text-sm ring-1 ring-tierra-300 has-checked:bg-campo-100 has-checked:ring-campo-600 dark:ring-tierra-600 dark:has-checked:bg-campo-900"
        >
          <input v-model="sexoDeLasNuevas" type="radio" class="sr-only" :value="opcion.valor" />
          {{ opcion.texto }}
        </label>
      </fieldset>
      <BotonBase variante="secundario" :icono="Plus" @click="agregarVarias">Agregar varios</BotonBase>
    </div>

    <ul
      ref="lista"
      class="max-h-96 divide-y divide-tierra-200 overflow-y-auto rounded-xl border border-tierra-200 dark:divide-tierra-700 dark:border-tierra-700"
    >
      <li
        v-for="(fila, indice) in filas"
        :key="fila.clave"
        class="flex items-end gap-2 p-2"
        :class="{ 'flex-wrap sm:flex-nowrap': conNombre }"
      >
        <span class="w-7 shrink-0 pb-3 text-right text-sm text-tierra-500">{{ indice + 1 }}</span>
        <!-- En el celular, con nombre, los dos campos llenan el renglón que deja el número (w-7 y la separación). -->
        <div class="flex min-w-0 flex-1 gap-2" :class="{ 'basis-[calc(100%-2.25rem)] sm:basis-0': conNombre }">
          <div class="min-w-0 flex-1">
            <CampoTexto
              v-model="fila.arete"
              etiqueta="Arete"
              sin-correccion
              :longitud-maxima="20"
              placeholder="Sin arete todavía"
              @keydown.enter.prevent="otraFila(fila.sexo)"
            />
          </div>
          <div v-if="conNombre" class="min-w-0 flex-1">
            <CampoTexto
              v-model="fila.nombre"
              etiqueta="Nombre"
              :longitud-maxima="60"
              @keydown.enter.prevent="otraFila(fila.sexo)"
            />
          </div>
        </div>
        <fieldset
          class="flex shrink-0 gap-1"
          :class="{ 'ml-auto sm:ml-0': conNombre }"
          :aria-label="`Sexo del animal ${indice + 1}`"
        >
          <label
            v-for="opcion in SEXOS"
            :key="opcion.valor"
            class="flex min-h-11 cursor-pointer items-center rounded-xl px-2.5 text-sm ring-1 ring-tierra-300 has-checked:bg-campo-100 has-checked:ring-campo-600 dark:ring-tierra-600 dark:has-checked:bg-campo-900"
          >
            <input
              v-model="fila.sexo"
              type="radio"
              class="sr-only"
              :name="`sexo-${fila.clave}`"
              :value="opcion.valor"
            />
            {{ opcion.texto }}
          </label>
        </fieldset>
        <button
          type="button"
          class="mb-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg text-tierra-600 hover:bg-tierra-100 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-tierra-300 dark:hover:bg-tierra-800"
          :aria-label="`Quitar el animal ${indice + 1}`"
          @click="emit('quitar', fila.clave)"
        >
          <X class="size-4" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
  </div>
</template>
