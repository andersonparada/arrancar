<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import { ArrowRight } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { rotuloDeAnimalEnManga } from '../../composables/pesos/captura-de-manga';
import type { CapturaDeMangaDesenvuelta } from '../../composables/pesos/tipos-de-manga';
import type { MetodoDePesaje } from '../../servicios/pesajes.api';
import SelectorDeMetodo from '../pesos/SelectorDeMetodo.vue';

/**
 * Pesar en serie: se escribe el arete (teclado numérico) y se toca el animal o se pulsa Intro; luego el peso y
 * «Siguiente». Tras guardar, el cursor vuelve al arete para el próximo animal.
 */
const props = defineProps<{ captura: CapturaDeMangaDesenvuelta }>();
const texto = defineModel<string>('texto', { required: true });
const peso = defineModel<string>('peso', { required: true });
const metodo = defineModel<MetodoDePesaje>('metodo', { required: true });
const campoDeArete = ref<HTMLElement | null>(null);
const campoDePeso = ref<HTMLElement | null>(null);

const enfocar = (campo: HTMLElement | null): void => campo?.querySelector('input')?.focus();

async function alElegirEscrito(): Promise<void> {
  if (await props.captura.elegirEscrito()) {
    await nextTick();
    enfocar(campoDePeso.value);
  }
}

async function alElegirUno(animal: Parameters<typeof props.captura.elegir>[0]): Promise<void> {
  if (!props.captura.elegir(animal)) return;
  await nextTick();
  enfocar(campoDePeso.value);
}

async function alSiguiente(): Promise<void> {
  if (await props.captura.guardar()) {
    await nextTick();
    enfocar(campoDeArete.value);
  }
}

onMounted(() => enfocar(campoDeArete.value));
</script>

<template>
  <form @submit.prevent="alSiguiente">
    <TarjetaBase class="space-y-4">
      <div ref="campoDeArete" @keydown.enter.prevent="alElegirEscrito">
        <CampoTexto
          v-model="texto"
          etiqueta="Arete del animal"
          tipo="search"
          modo-de-entrada="numeric"
          sin-correccion
          autocompletar="off"
          placeholder="Escriba el arete y pulse Intro"
        />
      </div>
      <p v-if="captura.aviso" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ captura.aviso }}</p>
      <ul
        v-if="!captura.elegido && captura.candidatos.length"
        class="divide-y divide-tierra-200 overflow-hidden rounded-xl border border-tierra-200 dark:divide-tierra-700 dark:border-tierra-700"
        aria-label="Animales que coinciden"
      >
        <li v-for="animal in captura.candidatos" :key="animal.id">
          <button
            type="button"
            class="min-h-12 w-full px-3 py-2 text-left font-medium hover:bg-tierra-50 focus-visible:bg-tierra-100 focus-visible:outline-none dark:hover:bg-tierra-800 dark:focus-visible:bg-tierra-800"
            @click="alElegirUno(animal)"
          >
            {{ rotuloDeAnimalEnManga(animal) }}
          </button>
        </li>
      </ul>
      <p v-if="captura.elegido" class="rounded-xl bg-campo-50 p-3 text-sm dark:bg-campo-950" role="status">
        <strong>{{ rotuloDeAnimalEnManga(captura.elegido) }}</strong>
        <template v-if="captura.ultimoPeso">
          · último peso {{ captura.unidad.mostrar(captura.ultimoPeso.pesoKg) }} el
          {{ formatearFecha(captura.ultimoPeso.fecha) }}
        </template>
        <template v-else> · sin pesos anteriores</template>
      </p>
      <div ref="campoDePeso">
        <CampoTexto
          v-model="peso"
          :etiqueta="`Peso (${captura.unidad.unidad})`"
          modo-de-entrada="decimal"
          sin-correccion
          autocompletar="off"
          :error="captura.errores.pesoKg"
        />
      </div>
      <SelectorDeMetodo v-model="metodo" nombre="metodo-de-la-manga" />
      <div class="flex flex-wrap items-center justify-end gap-3">
        <p v-if="captura.falta" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
          {{ captura.falta }}
        </p>
        <BotonBase
          tipo="submit"
          :icono="ArrowRight"
          :cargando="captura.enviando"
          :deshabilitado="!!captura.falta"
          class="min-h-12 w-full sm:w-auto"
        >
          Siguiente
        </BotonBase>
      </div>
    </TarjetaBase>
  </form>
</template>
