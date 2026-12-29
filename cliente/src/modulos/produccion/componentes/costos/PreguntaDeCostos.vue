<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { usarPreguntaDeCostos } from '../../composables/costos/usar-pregunta-de-costos';

/** No frena: es una tarjeta sobre la lista, sin ninguna respuesta marcada. */
const { pendiente, pospuesta, enviando, contestar, despues, retomar } = usarPreguntaDeCostos();
</script>

<template>
  <p v-if="pendiente && pospuesta" class="mb-4 text-sm text-tierra-600 dark:text-tierra-300">
    Falta decidir si los sueldos y el gas entran al costo.
    <button type="button" class="font-medium underline" @click="retomar">Contestar</button>
  </p>
  <TarjetaBase v-else-if="pendiente" class="mb-4">
    <h2 class="font-semibold">¿Quiere sumar los sueldos y el gas al costo de lo que hace?</h2>
    <p class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
      Así sabe cuánto le cuesta de verdad cada producto. Vale para los lotes nuevos; los ya hechos no cambian. Si tiene
      contador, pregúntele.
    </p>
    <div class="mt-3 flex flex-col gap-2 sm:flex-row" role="group" aria-label="Sueldos y gas en el costo">
      <BotonBase variante="secundario" :deshabilitado="enviando" @click="contestar(true)">Sí (recomendado)</BotonBase>
      <BotonBase variante="secundario" :deshabilitado="enviando" @click="contestar(false)">No</BotonBase>
      <BotonBase variante="fantasma" :deshabilitado="enviando" @click="despues">Contestar después</BotonBase>
    </div>
  </TarjetaBase>
</template>
