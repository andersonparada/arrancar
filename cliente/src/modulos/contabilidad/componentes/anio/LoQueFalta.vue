<script setup lang="ts">
import { CircleCheck, CircleX } from 'lucide-vue-next';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { enlacesDeHallazgo, vistaDeFaltante } from '../../composables/logica-del-anio';
import type { Faltante } from '../../servicios/ejercicios.api';
import type { Hallazgo } from '../../servicios/periodos.api';
import ListaDeHallazgosDeCierre from '../ListaDeHallazgosDeCierre.vue';
import AyudaDeFacturaTardia from './AyudaDeFacturaTardia.vue';
import EnlacesDeArreglo from './EnlacesDeArreglo.vue';

/** Primera parte: lo que impide cerrar (con dónde se arregla) y lo que conviene mirar. */
defineProps<{ ejercicio: number; faltantes: Faltante[]; hallazgos: Hallazgo[] }>();
</script>

<template>
  <TarjetaBase class="space-y-3">
    <h2 class="text-lg font-semibold">1. Lo que falta antes de cerrar</h2>
    <ul v-if="faltantes.length" class="space-y-2" aria-label="Lo que falta">
      <li
        v-for="vista in faltantes.map((f) => vistaDeFaltante(f, ejercicio))"
        :key="vista.codigo"
        class="flex gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
      >
        <CircleX class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div class="min-w-0 wrap-break-word">
          <p><span class="font-semibold">Falta: </span>{{ vista.texto }}</p>
          <ul v-if="vista.detalles.length" class="list-disc pl-5">
            <li v-for="detalle in vista.detalles" :key="detalle">{{ detalle }}</li>
          </ul>
          <EnlacesDeArreglo :enlaces="vista.enlace ? [vista.enlace] : []" />
        </div>
      </li>
    </ul>
    <p v-else class="flex items-center gap-2 text-sm text-campo-800 dark:text-campo-300">
      <CircleCheck class="size-4" aria-hidden="true" /> No falta nada: el año está listo para cerrar.
    </p>
    <ListaDeHallazgosDeCierre v-if="hallazgos.length" :hallazgos="hallazgos">
      <template #extra="{ hallazgo }">
        <EnlacesDeArreglo :enlaces="enlacesDeHallazgo(hallazgo.codigo, ejercicio)" />
        <AyudaDeFacturaTardia v-if="hallazgo.codigo === 'registrado_en_el_anio_siguiente'" :ejercicio="ejercicio" />
      </template>
    </ListaDeHallazgosDeCierre>
  </TarjetaBase>
</template>
