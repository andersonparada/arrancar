<script setup lang="ts">
import { CircleCheck, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { rotuloDeAnimalEnManga, type AnimalParaPesar } from '../../composables/pesos/captura-de-manga';

/** Lo que quedó de la manga de sanidad: a cuántos se aplicó, hasta cuándo dura el retiro y los que faltaron. */
defineProps<{
  cabezas: number;
  retiroDeCarne: string | null;
  retiroDeLeche: string | null;
  nombreDelLote: string | null;
  pendientes: AnimalParaPesar[] | null;
}>();
const emit = defineEmits<{ nueva: [] }>();
</script>

<template>
  <TarjetaBase class="space-y-4">
    <div class="flex items-center gap-3">
      <CircleCheck class="size-8 shrink-0 text-campo-600" aria-hidden="true" />
      <div>
        <h2 class="font-semibold">Manga terminada</h2>
        <p class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
          Se aplicó a {{ cabezas }} {{ cabezas === 1 ? 'animal' : 'animales' }}.
          <template v-if="retiroDeCarne"
            >No venda su carne hasta el {{ formatearFecha(retiroDeCarne) }} inclusive.
          </template>
          <template v-if="retiroDeLeche"
            >No entregue su leche hasta el {{ formatearFecha(retiroDeLeche) }} inclusive.</template
          >
        </p>
      </div>
    </div>
    <div v-if="pendientes?.length">
      <p class="text-sm font-medium">Del lote {{ nombreDelLote }} faltaron {{ pendientes.length }}:</p>
      <p class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
        {{ pendientes.map((animal) => rotuloDeAnimalEnManga(animal)).join(', ') }}
      </p>
    </div>
    <BotonBase :icono="Plus" @click="emit('nueva')">Preparar otra manga</BotonBase>
  </TarjetaBase>
</template>
