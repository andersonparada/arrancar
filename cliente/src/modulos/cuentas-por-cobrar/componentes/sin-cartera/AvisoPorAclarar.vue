<script setup lang="ts">
import { computed } from 'vue';
import {
  alarmasPorAclarar,
  CONSECUENCIA_DE_NO_ACLARAR,
  notaDeConsumidorFinal,
} from '../../composables/sin-cartera/por-aclarar';
import type { SinAclarar } from '../../servicios/tipos-de-sin-cartera';
import { VENTANA_SIN_CARTERA } from '../../textos-de-sin-cartera';

/** Lo que la bandeja deja fuera porque Libro de ventas no dice cómo se cobró. */
const props = defineProps<{ resumen: SinAclarar; verEnElLibro: boolean }>();
const alarmas = computed(() => alarmasPorAclarar(props.resumen));
const consumidorFinal = computed(() => notaDeConsumidorFinal(props.resumen));
</script>

<template>
  <div v-if="alarmas.length || consumidorFinal" class="mb-4 space-y-2 text-sm">
    <div v-if="alarmas.length" class="rounded-lg border border-trigo-400 p-3" role="status">
      <p v-for="alarma in alarmas" :key="alarma" class="font-medium">{{ alarma }}</p>
      <p class="mt-1">{{ CONSECUENCIA_DE_NO_ACLARAR }}</p>
      <RouterLink v-if="verEnElLibro" class="underline" :to="{ name: 'libro-de-ventas.documentos' }">
        {{ VENTANA_SIN_CARTERA.verEnElLibroDeVentas }}
      </RouterLink>
      <p v-else>{{ VENTANA_SIN_CARTERA.pidaQueRevisen }}</p>
    </div>
    <p v-if="consumidorFinal" class="text-tierra-500">{{ consumidorFinal }}</p>
  </div>
</template>
