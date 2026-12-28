<script setup lang="ts">
import { computed } from 'vue';
import { Palmtree } from 'lucide-vue-next';
import type { VacacionesDelPeriodo } from '../../composables/planillas/ausentes-por-vacaciones';

/** Informa, sin pedir motivo, quién falta en la planilla o sale con menos días por estar de vacaciones. */
const props = defineProps<{ vacaciones: VacacionesDelPeriodo; nombre: (trabajadorId: string) => string }>();

const TITULOS = {
  estaran: 'De vacaciones en este período',
  noAparecen: 'No aparecen: están de vacaciones',
  conMenosDias: 'Aparecen con menos días por vacaciones',
} as const;

const grupos = computed(() =>
  (Object.keys(TITULOS) as (keyof typeof TITULOS)[])
    .filter((clave) => props.vacaciones[clave].length)
    .map((clave) => ({
      titulo: TITULOS[clave],
      personas: props.vacaciones[clave]
        .map((p) => ({ ...p, nombre: props.nombre(p.trabajadorId) }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    })),
);
</script>

<template>
  <section
    v-if="grupos.length"
    class="space-y-2 rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-700/40"
    aria-label="Vacaciones en el período"
  >
    <div v-for="grupo in grupos" :key="grupo.titulo">
      <h2 class="flex items-center gap-2 font-medium">
        <Palmtree class="size-4 shrink-0" aria-hidden="true" />{{ grupo.titulo }}
      </h2>
      <ul class="mt-1 max-h-48 space-y-1 overflow-y-auto">
        <li v-for="persona in grupo.personas" :key="persona.trabajadorId">
          {{ persona.nombre }}, {{ persona.fechas }}
        </li>
      </ul>
    </div>
  </section>
</template>
