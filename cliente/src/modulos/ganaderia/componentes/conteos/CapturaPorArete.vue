<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { nombreDeCategoria } from '../../composables/animales/textos-de-animales';
import type { AnimalVisto } from '../../composables/conteos/manga-de-conteo';
import { rotuloDeAnimalEnManga } from '../../composables/pesos/captura-de-manga';
import type { Animal } from '../../servicios/animales.api';

/**
 * Escribir el arete y pulsar Intro cuenta al animal. Solo un arete exacto se cuenta solo; si hay parecidos se tocan en
 * la lista. El cursor vuelve al campo para seguir con el próximo.
 */
defineProps<{
  candidatos: Animal[];
  aviso: string;
  avisoDeBusqueda: string;
  vistos: AnimalVisto[];
  total: number;
  ocupado: boolean;
}>();
const emit = defineEmits<{ intro: []; elegir: [animal: Animal]; deshacer: [animalId: string] }>();
const texto = defineModel<string>('texto', { required: true });
const zona = ref<HTMLElement | null>(null);
const enfocar = (): void => zona.value?.querySelector<HTMLElement>('input')?.focus();

function elegir(animal: Animal): void {
  emit('elegir', animal);
  setTimeout(enfocar, 0);
}

onMounted(enfocar);
</script>

<template>
  <TarjetaBase class="space-y-4">
    <div ref="zona" @keydown.enter.prevent="emit('intro')">
      <CampoTexto
        v-model="texto"
        etiqueta="Arete o DIIO del animal"
        tipo="search"
        modo-de-entrada="text"
        sin-correccion
        autocompletar="off"
        placeholder="Escriba el arete y pulse Intro"
      />
    </div>
    <p v-if="avisoDeBusqueda" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ avisoDeBusqueda }}</p>
    <p v-else-if="aviso" class="text-sm text-campo-800 dark:text-campo-300" role="status">{{ aviso }}</p>

    <ul
      v-if="candidatos.length"
      class="divide-y divide-tierra-200 overflow-hidden rounded-xl border border-tierra-200 dark:divide-tierra-700 dark:border-tierra-700"
      aria-label="Animales que coinciden: toque el que corresponde"
    >
      <li v-for="animal in candidatos" :key="animal.id">
        <button
          type="button"
          class="min-h-12 w-full px-3 py-2 text-left font-medium hover:bg-tierra-50 focus-visible:bg-tierra-100 focus-visible:outline-none dark:hover:bg-tierra-800 dark:focus-visible:bg-tierra-800"
          :disabled="ocupado"
          @click="elegir(animal)"
        >
          {{ rotuloDeAnimalEnManga(animal) }}
          <span class="ml-2 text-sm font-normal text-tierra-600 dark:text-tierra-300">{{
            nombreDeCategoria(animal.categoria)
          }}</span>
        </button>
      </li>
    </ul>

    <div>
      <h2 class="mb-1 text-sm font-semibold">
        Contados en esta sesión ({{ vistos.length }}) · en el conteo: {{ total }}
      </h2>
      <p v-if="!vistos.length" class="text-sm text-tierra-600 dark:text-tierra-300">Todavía no ha contado ninguno.</p>
      <ul v-else class="max-h-72 divide-y divide-tierra-200 overflow-y-auto dark:divide-tierra-700">
        <li v-for="visto in vistos" :key="visto.id" class="flex items-center justify-between gap-2 py-1.5">
          <span class="min-w-0 truncate">
            {{ rotuloDeAnimalEnManga(visto) }}
            <span class="text-sm text-tierra-600 dark:text-tierra-300">· {{ nombreDeCategoria(visto.categoria) }}</span>
          </span>
          <BotonBase
            variante="secundario"
            pequeno
            :icono="Undo2"
            :deshabilitado="ocupado"
            @click="emit('deshacer', visto.id)"
          >
            Deshacer
          </BotonBase>
        </li>
      </ul>
    </div>
  </TarjetaBase>
</template>
