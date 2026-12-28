<script setup lang="ts">
import { useId } from 'vue';
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import {
  NOMBRES_DE_ESTADO_DE_PLANILLA,
  TONOS_DE_ESTADO,
  numeroDePlanilla,
} from '../../composables/planillas/edicion-de-planilla';
import type { GrupoDelBono } from '../../servicios/prestaciones.api';
import PersonaDelBono from './PersonaDelBono.vue';

/** Un grupo de pago: sus planillas de Bono 14 y lo que le toca a cada persona. */
defineProps<{ grupo: GrupoDelBono; verFicha: boolean }>();
const idDelTitulo = useId();
</script>

<template>
  <section :aria-labelledby="idDelTitulo" class="space-y-2">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <h2 :id="idDelTitulo" class="text-lg font-semibold">{{ grupo.nombre }}</h2>
      <RouterLink
        v-for="planilla in grupo.planillas"
        :key="planilla.id"
        class="inline-flex items-center gap-1.5 text-sm font-medium text-campo-700 underline dark:text-campo-300"
        :to="{ name: 'planilla.planillas.ficha', params: { planillaId: planilla.id } }"
      >
        Planilla {{ numeroDePlanilla(planilla) }}
        <InsigniaBase :tono="TONOS_DE_ESTADO[planilla.estado]">
          {{ NOMBRES_DE_ESTADO_DE_PLANILLA[planilla.estado] }}
        </InsigniaBase>
      </RouterLink>
    </div>
    <p v-if="grupo.fueraDeAlcance" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10">
      No ve a todas las personas de este grupo. Pida que lo prepare quien las vea a todas.
    </p>
    <ul v-else class="grid items-start gap-2 lg:grid-cols-2">
      <li v-for="persona in grupo.personas" :key="persona.trabajadorId">
        <PersonaDelBono :persona="persona" :ver-ficha="verFicha" />
      </li>
    </ul>
  </section>
</template>
