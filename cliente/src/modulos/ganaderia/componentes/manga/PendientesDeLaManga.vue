<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { rotuloDeAnimalEnManga, type AnimalParaPesar } from '../../composables/pesos/captura-de-manga';

/** Los animales del lote que faltan; tocar uno lo deja elegido (pesar) o le aplica el producto (sanidad). */
withDefaults(defineProps<{ pendientes: AnimalParaPesar[]; verbo?: string }>(), { verbo: 'pesar' });
const emit = defineEmits<{ elegir: [animal: AnimalParaPesar] }>();
</script>

<template>
  <TarjetaBase>
    <details>
      <summary
        class="min-h-11 cursor-pointer py-2 font-semibold focus-visible:outline-2 focus-visible:outline-campo-600"
      >
        Faltan por {{ verbo }}: {{ pendientes.length }}
      </summary>
      <p v-if="!pendientes.length" class="pt-1 text-sm text-campo-800 dark:text-campo-300">
        Ya se terminó con todos los animales del lote.
      </p>
      <ul v-else class="flex flex-wrap gap-1.5 pt-2" :aria-label="`Animales que faltan por ${verbo}`">
        <li v-for="animal in pendientes" :key="animal.id">
          <button
            type="button"
            class="inline-flex min-h-10 items-center rounded-full bg-tierra-100 px-3 text-sm hover:bg-tierra-200 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:bg-tierra-800 dark:hover:bg-tierra-700"
            @click="emit('elegir', animal)"
          >
            {{ rotuloDeAnimalEnManga(animal) }}
          </button>
        </li>
      </ul>
    </details>
  </TarjetaBase>
</template>
