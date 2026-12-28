<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { Plus, X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { claseElegida, valorDeClase, type ClaseDeAnimal } from '../../composables/salidas/clase-de-animal';
import type { FilaDeAnimalComprado } from '../../composables/salidas/edicion-de-compra';

/**
 * Los animales que entran por la compra, uno por fila: arete (y nombre, en caballos, burros y mulas) y qué es, que ya
 * dice el sexo. Con Enter se abre otra fila de la misma clase, para escribir una tanda sin soltar el teclado; «Agregar
 * varios» abre de golpe las que hagan falta. En el celular la fila va en dos renglones: arete arriba, qué es abajo.
 */
defineProps<{ errores?: Record<string, string>; conNombre: boolean; clases: { valor: string; texto: string }[] }>();
const emit = defineEmits<{
  agregar: [cantidad: number, clase: ClaseDeAnimal | null];
  agregarVarios: [cantidad: number, clase: ClaseDeAnimal | null];
  quitar: [clave: number];
}>();
const filas = defineModel<FilaDeAnimalComprado[]>({ required: true });

const cantidad = ref('5');
const claseDeLasNuevas = ref<string | null>(null);
const lista = ref<HTMLElement | null>(null);

function elegirClase(fila: FilaDeAnimalComprado, valor: string | null | undefined): void {
  const clase = claseElegida(valor ?? null);
  if (clase) Object.assign(fila, clase);
}

async function otraFila(fila: FilaDeAnimalComprado): Promise<void> {
  emit('agregar', 1, claseElegida(valorDeClase(fila)));
  await nextTick();
  lista.value?.querySelector<HTMLInputElement>('li:last-child input')?.focus();
}
const agregarVarias = () => emit('agregarVarios', Number(cantidad.value) || 0, claseElegida(claseDeLasNuevas.value));
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-end gap-2">
      <div class="w-24">
        <CampoTexto v-model="cantidad" etiqueta="Cuántos" modo-de-entrada="numeric" sin-correccion />
      </div>
      <div class="min-w-40 flex-1 sm:max-w-60">
        <CampoSelector v-model="claseDeLasNuevas" etiqueta="Qué son" :opciones="clases" />
      </div>
      <BotonBase variante="secundario" :icono="Plus" @click="agregarVarias">Agregar varios</BotonBase>
    </div>

    <ul
      ref="lista"
      class="max-h-96 divide-y divide-tierra-200 overflow-y-auto rounded-xl border border-tierra-200 dark:divide-tierra-700 dark:border-tierra-700"
    >
      <li v-for="(fila, indice) in filas" :key="fila.clave" class="flex flex-wrap items-start gap-2 p-2 sm:flex-nowrap">
        <span class="w-7 shrink-0 pt-9 text-right text-sm text-tierra-500">{{ indice + 1 }}</span>
        <!-- En el celular los campos llenan el renglón que deja el número (w-7 y la separación). -->
        <div class="flex min-w-0 flex-1 basis-[calc(100%-2.25rem)] gap-2 sm:basis-0">
          <div class="min-w-0 flex-1">
            <CampoTexto
              v-model="fila.arete"
              etiqueta="Arete"
              sin-correccion
              :longitud-maxima="20"
              placeholder="SA-001 si no tiene"
              :error="errores?.[`animales.${indice}.arete`]"
              @keydown.enter.prevent="otraFila(fila)"
            />
          </div>
          <div v-if="conNombre" class="min-w-0 flex-1">
            <CampoTexto
              v-model="fila.nombre"
              etiqueta="Nombre"
              :longitud-maxima="60"
              @keydown.enter.prevent="otraFila(fila)"
            />
          </div>
        </div>
        <!-- En pantallas anchas baja lo que ocupa la etiqueta de «Arete», para quedar a su altura. -->
        <div class="ml-9 min-w-0 flex-1 sm:ml-0 sm:pt-[1.625rem]">
          <CampoSelector
            :model-value="valorDeClase(fila)"
            :etiqueta="`Qué es el animal ${indice + 1}`"
            ocultar-etiqueta
            texto-vacio="Qué es"
            :opciones="clases"
            :error="errores?.[`animales.${indice}.categoria`]"
            @update:model-value="(valor) => elegirClase(fila, valor)"
          />
        </div>
        <button
          type="button"
          class="flex size-10 shrink-0 items-center justify-center rounded-lg text-tierra-600 hover:bg-tierra-100 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-tierra-300 sm:mt-[1.625rem] dark:hover:bg-tierra-800"
          :aria-label="`Quitar el animal ${indice + 1}`"
          @click="emit('quitar', fila.clave)"
        >
          <X class="size-4" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <p v-if="errores?.animales" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.animales }}</p>
  </div>
</template>
