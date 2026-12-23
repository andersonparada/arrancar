<script setup lang="ts">
import { Users } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { puedeIrARepartir } from '../../composables/jornadas/enlaces-del-reparto';
import { TEXTOS_DE_PENDIENTE } from '../../composables/planillas/jornadas-de-la-planilla';
import type { JornadaPendiente, JornadasDeLaPlanilla } from '../../servicios/planillas.api';

/** Las jornadas de las cuadrillas del grupo que esta planilla todavía no paga. */
defineProps<{ datos: JornadasDeLaPlanilla }>();
const sesion = usarSesion();
const reparte = puedeIrARepartir(sesion.puede);
const seReparte = (jornada: JornadaPendiente) => reparte && jornada.seVe && jornada.pendiente !== 'sin_calcular';
</script>

<template>
  <div class="space-y-2">
    <ul
      class="divide-y divide-tierra-100 rounded-2xl bg-white ring-1 ring-tierra-200/70 dark:divide-tierra-700 dark:bg-tierra-800/60 dark:ring-tierra-700"
    >
      <li
        v-for="jornada in datos.jornadas"
        :key="jornada.jornadaId"
        class="flex flex-wrap items-center gap-3 p-3 text-sm"
      >
        <span class="min-w-0 flex-1">
          <span class="block truncate font-medium">{{ jornada.cuadrilla }}</span>
          <span class="block text-tierra-600 dark:text-tierra-300">
            {{ formatearFecha(jornada.fecha) }} · {{ jornada.personas }} persona(s) ·
            {{ TEXTOS_DE_PENDIENTE[jornada.pendiente] }}
          </span>
        </span>
        <RouterLink
          v-if="seReparte(jornada)"
          :to="{ name: 'planilla.jornadas.repartir', params: { jornadaId: jornada.jornadaId } }"
          class="inline-flex min-h-11 items-center gap-2 rounded-lg bg-campo-700 px-4 text-sm font-medium text-white hover:bg-campo-800 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:bg-campo-600"
        >
          <Users class="size-4" aria-hidden="true" />
          Repartir
        </RouterLink>
      </li>
    </ul>
    <p v-if="datos.fueraDeSuAlcance" class="text-sm text-tierra-600 dark:text-tierra-300">
      Además hay {{ datos.fueraDeSuAlcance }} jornada(s) pendiente(s) de localidades que usted no ve.
    </p>
  </div>
</template>
