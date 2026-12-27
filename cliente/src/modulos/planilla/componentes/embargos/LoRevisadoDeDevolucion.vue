<script setup lang="ts">
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { cuentasDe, periodoDe } from '../../composables/embargos/retenido-de-mas';
import type { DevolucionRevisada } from '../../servicios/embargos-de-mas.tipos';

/** Período por período, lo que se retuvo, lo correcto y lo que se le devolvería a la persona. */
defineProps<{ revisado: DevolucionRevisada }>();
</script>

<template>
  <section class="space-y-2">
    <h3 class="font-semibold">Lo que se devolvería, medido hoy</h3>
    <ul class="space-y-1">
      <li v-for="linea in revisado.lineas" :key="linea.lineaId" class="wrap-break-word">
        {{ periodoDe(linea) }}: {{ cuentasDe(linea) }} Se le devuelven
        <span class="font-semibold tabular-nums">{{ formatearMonto(linea.devolvible) }}</span
        >.
      </li>
    </ul>
  </section>
</template>
