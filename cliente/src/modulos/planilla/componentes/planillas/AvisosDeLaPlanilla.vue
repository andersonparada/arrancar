<script setup lang="ts">
import { nombreConNotas } from '../../composables/faltas/septimo-con-falta';
import { CircleCheck, Info, TriangleAlert } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import type { AvisoAgrupado } from '../../composables/planillas/avisos-de-recibo';

/** Lo que el cálculo encontró que conviene revisar, agrupado por tipo con las personas que alcanza. */
defineProps<{ avisos: AvisoAgrupado[]; calculada: boolean }>();

const CLASES: Record<AvisoAgrupado['gravedad'], string> = {
  destacado: 'bg-red-50 text-red-950 ring-2 ring-red-400 dark:bg-red-950/30 dark:text-red-100 dark:ring-red-600',
  revisar: 'bg-amber-50 text-amber-950 ring-amber-300 dark:bg-amber-950/30 dark:text-amber-100 dark:ring-amber-700',
  informativo: 'bg-white ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700',
};
</script>

<template>
  <EstadoVacio
    v-if="!calculada"
    :icono="Info"
    titulo="Los avisos salen al calcular"
    descripcion="Cuando calcule la planilla, aquí verá lo que conviene revisar antes de aprobarla."
  />
  <EstadoVacio
    v-else-if="!avisos.length"
    :icono="CircleCheck"
    titulo="Sin avisos"
    descripcion="El cálculo no encontró nada que revisar."
  />
  <ul v-else class="space-y-3">
    <li v-for="aviso in avisos" :key="aviso.codigo" class="rounded-2xl p-4 ring-1" :class="CLASES[aviso.gravedad]">
      <p class="flex gap-2 text-sm font-medium">
        <component
          :is="aviso.gravedad === 'informativo' ? Info : TriangleAlert"
          class="mt-0.5 size-4 shrink-0"
          aria-hidden="true"
        />
        {{ aviso.texto }}
      </p>
      <p class="mt-2 text-sm">
        <span class="font-medium"
          >{{ aviso.personas.length === 1 ? '1 persona' : `${aviso.personas.length} personas` }}:</span
        >
        {{ aviso.personas.map(nombreConNotas).join(', ') }}
      </p>
    </li>
  </ul>
</template>
