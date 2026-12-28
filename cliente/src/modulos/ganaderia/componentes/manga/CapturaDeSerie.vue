<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import { ArrowRight } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { rotuloDeAnimalEnManga } from '../../composables/pesos/captura-de-manga';
import type { EdicionDeActividad } from '../../composables/reproduccion/captura-de-actividad';
import type { CapturaDeActividadDesenvuelta } from '../../composables/reproduccion/tipos-de-captura';
import type { AnimalDeLaSerie } from '../../composables/reproduccion/usar-animal-de-la-serie';
import { rotuloDeCria } from '../../composables/reproduccion/filas-de-pendientes';
import CamposDeLaActividad from './CamposDeLaActividad.vue';

/**
 * Servicios, palpación, destete y arete en serie: se escribe el arete (o se toca la cría de la lista), se llena lo de la
 * actividad y «Siguiente». Tras guardar, el cursor vuelve a buscar al próximo animal.
 */
const props = defineProps<{ captura: CapturaDeActividadDesenvuelta; unidad: string }>();
const texto = defineModel<string>('texto', { required: true });
const edicion = defineModel<EdicionDeActividad>('edicion', { required: true });
const buscador = ref<HTMLElement | null>(null);
const campos = ref<HTMLElement | null>(null);
const enfocar = (zona: HTMLElement | null): void => zona?.querySelector<HTMLElement>('input')?.focus();

async function alElegir(animal: AnimalDeLaSerie): Promise<void> {
  if (!props.captura.elegir(animal)) return;
  await nextTick();
  enfocar(campos.value);
}

async function alElegirEscrito(): Promise<void> {
  if (await props.captura.elegirEscrito()) {
    await nextTick();
    enfocar(campos.value);
  }
}

async function alIntro(): Promise<void> {
  if (!props.captura.deLista) return alElegirEscrito();
  const unica = props.captura.crias.length === 1 ? props.captura.crias[0] : undefined;
  if (unica) await alElegir(unica);
}

async function alSiguiente(): Promise<void> {
  if (await props.captura.guardar()) {
    await nextTick();
    enfocar(buscador.value);
  }
}

onMounted(() => enfocar(buscador.value));
</script>

<template>
  <form @submit.prevent="alSiguiente">
    <TarjetaBase class="space-y-4">
      <div ref="buscador" @keydown.enter.prevent="alIntro">
        <CampoTexto
          v-model="texto"
          :etiqueta="captura.deLista ? 'Buscar cría' : 'Arete de la hembra'"
          tipo="search"
          :modo-de-entrada="captura.deLista ? 'text' : 'numeric'"
          sin-correccion
          autocompletar="off"
          :placeholder="captura.deLista ? 'Arete, nombre o madre; o toque una cría' : 'Escriba el arete y pulse Intro'"
        />
      </div>
      <p v-if="captura.aviso" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ captura.aviso }}</p>

      <ul
        v-if="!captura.elegido && captura.deLista"
        class="divide-y divide-tierra-200 overflow-hidden rounded-xl border border-tierra-200 dark:divide-tierra-700 dark:border-tierra-700"
        aria-label="Crías de la finca"
      >
        <li v-for="cria in captura.crias" :key="cria.id">
          <button
            type="button"
            class="min-h-12 w-full px-3 py-2 text-left font-medium hover:bg-tierra-50 focus-visible:bg-tierra-100 focus-visible:outline-none dark:hover:bg-tierra-800 dark:focus-visible:bg-tierra-800"
            @click="alElegir(cria)"
          >
            {{ rotuloDeCria(cria) }}
          </button>
        </li>
        <li v-if="!captura.crias.length" class="px-3 py-3 text-sm text-tierra-600 dark:text-tierra-300">
          No hay crías que coincidan: revise lo escrito o la finca de la manga.
        </li>
      </ul>
      <ul
        v-else-if="!captura.elegido && captura.candidatos.length"
        class="divide-y divide-tierra-200 overflow-hidden rounded-xl border border-tierra-200 dark:divide-tierra-700 dark:border-tierra-700"
        aria-label="Hembras que coinciden"
      >
        <li v-for="animal in captura.candidatos" :key="animal.id">
          <button
            type="button"
            class="min-h-12 w-full px-3 py-2 text-left font-medium hover:bg-tierra-50 focus-visible:bg-tierra-100 focus-visible:outline-none dark:hover:bg-tierra-800 dark:focus-visible:bg-tierra-800"
            @click="alElegir(animal)"
          >
            {{ rotuloDeAnimalEnManga(animal) }}
          </button>
        </li>
      </ul>

      <p v-if="captura.elegido" class="rounded-xl bg-campo-50 p-3 text-sm dark:bg-campo-950" role="status">
        Registrando a
        <strong>{{ captura.deLista ? rotuloDeCria(captura.elegido) : rotuloDeAnimalEnManga(captura.elegido) }}</strong>
      </p>
      <div v-if="captura.actividad && captura.elegido" ref="campos">
        <CamposDeLaActividad
          v-model="edicion"
          :actividad="captura.actividad"
          :unidad="unidad"
          :especie="captura.elegido.especie"
          :errores="captura.errores"
        />
      </div>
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
