<script setup lang="ts">
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { FechaEnDescanso } from '../../servicios/revision.api';

/** Lo aprobado no se recalcula: se avisa lo pagado de menos y se ofrece la complementaria, que nunca se crea sola. */
defineProps<{ fechas: FechaEnDescanso[] }>();
</script>

<template>
  <section class="space-y-2 rounded-xl bg-amber-100 p-3 text-sm dark:bg-amber-900/40" role="status">
    <h3 class="font-medium">Se pagó sin recargo en asueto o descanso</h3>
    <ul class="space-y-1">
      <template v-for="fecha in fechas" :key="fecha.fecha">
        <li v-for="persona in fecha.personas" :key="persona.trabajadorId">
          {{ formatearFecha(fecha.fecha) }} · {{ persona.nombre
          }}<template v-if="persona.diferencia">: faltaron {{ formatearMonto(persona.diferencia) }}</template>
        </li>
      </template>
    </ul>
    <p>
      Esta planilla no se recalcula. Cree su complementaria y anote en ella la diferencia como un monto. No cuenta lo
      que suba el séptimo.
    </p>
  </section>
</template>
