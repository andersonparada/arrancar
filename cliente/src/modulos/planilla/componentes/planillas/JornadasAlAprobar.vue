<script setup lang="ts">
import { computed } from 'vue';
import { avisosAlAprobar } from '../../composables/planillas/jornadas-de-la-planilla';
import type { JornadasDeLaPlanilla } from '../../servicios/planillas.api';

/** Lo de las cuadrillas que detiene la aprobación o que conviene saber antes de aprobar. */
const props = defineProps<{ datos: JornadasDeLaPlanilla }>();
const avisos = computed(() => avisosAlAprobar(props.datos));
</script>

<template>
  <section v-if="avisos.length" aria-label="Jornadas de cuadrilla" class="space-y-2">
    <p
      v-for="aviso in avisos"
      :key="aviso.texto"
      class="rounded-xl p-3 text-sm"
      :class="
        aviso.detiene
          ? 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200'
          : 'bg-trigo-300/30 dark:bg-trigo-500/10'
      "
      :role="aviso.detiene ? 'alert' : undefined"
    >
      {{ aviso.texto }}
    </p>
  </section>
</template>
