<script setup lang="ts">
import { Clock } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { EventoDelAnimal } from '../../composables/animales/linea-de-tiempo';

/** Todo lo que le ha pasado al animal, del más reciente al más antiguo. */
defineProps<{ eventos: EventoDelAnimal[] }>();
</script>

<template>
  <EstadoVacio v-if="!eventos.length" :icono="Clock" titulo="Todavía no hay nada que contar" />
  <TarjetaBase v-else>
    <ol class="relative space-y-5 border-l-2 border-tierra-200 pl-5 dark:border-tierra-700">
      <li v-for="evento in eventos" :key="evento.id" class="relative">
        <span
          class="absolute top-1.5 -left-[1.6rem] size-3 rounded-full bg-campo-600 ring-4 ring-white dark:ring-tierra-900"
          aria-hidden="true"
        />
        <time class="text-xs text-tierra-600 dark:text-tierra-300" :datetime="evento.fecha">
          {{ formatearFecha(evento.fecha) }}
        </time>
        <p class="font-medium">{{ evento.titulo }}</p>
        <p v-if="evento.detalle" class="text-sm text-tierra-600 dark:text-tierra-300">{{ evento.detalle }}</p>
      </li>
    </ol>
  </TarjetaBase>
</template>
