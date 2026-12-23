<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearCantidad } from '@/modulos/core/utilidades/formato';
import { textoDeUnidades } from '../../composables/jornadas/situaciones';
import { textoDeLasQueNoVe } from '../../composables/jornadas/textos-de-las-altas';
import type { AsistenteDeJornada, FormaDePago } from '../../servicios/jornadas.api';

/** Quiénes estuvieron y cómo se les paga esa jornada. */
defineProps<{ asistentes: AsistenteDeJornada[]; unidad: string | null; noVe?: number }>();

const FORMAS: Record<FormaDePago, string> = {
  dia: 'El día',
  tarea: 'Sus tareas',
  dia_y_tarea: 'El día y sus tareas',
  sueldo: 'Con su sueldo',
};
</script>

<template>
  <TarjetaBase>
    <h2 class="mb-2 text-base font-semibold">Personas ({{ asistentes.length + (noVe ?? 0) }})</h2>
    <ul class="divide-y divide-tierra-100 text-sm dark:divide-tierra-700">
      <li v-for="persona in asistentes" :key="persona.trabajadorId" class="flex flex-wrap justify-between gap-2 py-2">
        <span class="min-w-0">
          <span class="font-medium">{{ persona.nombre }}</span>
          <span class="text-tierra-500"> · {{ persona.codigo }}</span>
          <InsigniaBase v-if="persona.altaEnElReparto" tono="trigo" class="ml-2">Alta en este reparto</InsigniaBase>
        </span>
        <span class="text-tierra-600 dark:text-tierra-300">
          {{ formatearCantidad(persona.jornales) }} jornal<template v-if="persona.unidades">
            · {{ textoDeUnidades(persona.unidades, unidad) }}</template
          >
          · {{ FORMAS[persona.sePagaPor] }}
        </span>
      </li>
    </ul>
    <p v-if="noVe" class="mt-2 text-sm text-tierra-600 dark:text-tierra-300">{{ textoDeLasQueNoVe(noVe) }}</p>
  </TarjetaBase>
</template>
