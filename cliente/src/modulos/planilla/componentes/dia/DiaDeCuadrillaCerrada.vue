<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { DiaGuardado } from '../../servicios/dias-de-cuadrilla.tipos';
import ResumenDelDia from './ResumenDelDia.vue';

/** Un día abierto desde los pendientes cuya cuadrilla ya se cerró: se lee y se dice cómo corregirlo. */
defineProps<{ dia: DiaGuardado }>();
defineEmits<{ otro: [] }>();
</script>

<template>
  <div class="space-y-4">
    <div class="space-y-2 rounded-2xl bg-trigo-300/30 p-4 text-sm dark:bg-trigo-500/10" role="status">
      <p class="font-medium">{{ dia.cuadrilla }} · {{ formatearFecha(dia.fecha) }}</p>
      <p>Esta cuadrilla ya está cerrada. Para corregir el día, reábrala (o pida a la oficina que la reabra).</p>
      <BotonBase variante="secundario" pequeno @click="$emit('otro')">Anotar otro día</BotonBase>
    </div>
    <ResumenDelDia :dia="dia" />
  </div>
</template>
