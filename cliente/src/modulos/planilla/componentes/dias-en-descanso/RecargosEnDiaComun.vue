<script setup lang="ts">
import FechaConRecargo from './FechaConRecargo.vue';
import type { FechaConRecargos } from '../../servicios/revision.api';

/** El recargo que quedó en una fecha que ya es común: impide aprobar. */
defineProps<{ planillaId: string; fechas: FechaConRecargos[]; puede: boolean }>();
defineEmits<{ cambio: [] }>();
</script>

<template>
  <section class="space-y-3 rounded-xl bg-amber-100 p-3 text-sm dark:bg-amber-900/40" role="status">
    <h3 class="font-medium">Trabajo con recargo en un día que ya es común</h3>
    <p>
      El asueto de esa fecha se quitó o cambió después de anotarlo: así se pagaría el recargo sin el día. No se puede
      aprobar mientras quede alguno.
    </p>
    <p v-if="!puede">Lo resuelve quien puede anotar novedades y calcular la planilla.</p>
    <FechaConRecargo
      v-for="fecha in fechas"
      :key="fecha.fecha"
      :planilla-id="planillaId"
      :fecha="fecha"
      :puede="puede"
      @cambio="$emit('cambio')"
    />
  </section>
</template>
