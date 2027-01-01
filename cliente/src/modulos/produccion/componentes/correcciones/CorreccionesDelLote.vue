<script setup lang="ts">
import { RouterLink } from 'vue-router';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFechaHora } from '@/modulos/core/utilidades/formato';
import {
  ESTADOS_DE_CORRECCION,
  marcasDe,
  resumenDeLaCorreccion,
  TONOS_DE_CORRECCION,
} from '../../composables/correcciones/textos-de-correccion';
import type { Correccion } from '../../servicios/correcciones.api';

/** En la ficha del lote: lo que se ha pedido corregir y en qué quedó. */
defineProps<{ correcciones: Correccion[] }>();
</script>

<template>
  <TarjetaBase v-if="correcciones.length">
    <h2 class="mb-2 font-semibold">Correcciones de peso</h2>
    <ul class="divide-y divide-tierra-100 dark:divide-tierra-700">
      <li v-for="correccion in correcciones" :key="correccion.id" class="py-2 text-sm">
        <div class="flex flex-wrap items-center gap-2">
          <RouterLink
            :to="{ name: 'produccion.correcciones.ficha', params: { correccionId: correccion.id } }"
            class="rounded font-medium text-campo-700 underline focus-visible:ring-2 focus-visible:ring-campo-500 dark:text-campo-300"
          >
            Corrección n.º {{ correccion.numero }}
          </RouterLink>
          <InsigniaBase :tono="TONOS_DE_CORRECCION[correccion.estado]">
            {{ ESTADOS_DE_CORRECCION[correccion.estado] }}
          </InsigniaBase>
          <InsigniaBase v-for="marca in marcasDe(correccion)" :key="marca" tono="rojo">{{ marca }}</InsigniaBase>
        </div>
        <p class="break-words">{{ resumenDeLaCorreccion(correccion) }}</p>
        <p class="text-tierra-600 dark:text-tierra-300">
          La pidió {{ correccion.pedidaPorNombre }} el {{ formatearFechaHora(correccion.pedidaEn) }}
        </p>
      </li>
    </ul>
  </TarjetaBase>
</template>
