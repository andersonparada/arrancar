<script setup lang="ts">
import { computed } from 'vue';
import { lineasDelDia } from '../../composables/dia/dia-guardado';
import type { DiaGuardado } from '../../servicios/dias-de-cuadrilla.tipos';

/** Lo que quedó guardado, solo para leerlo. */
const props = defineProps<{ dia: DiaGuardado }>();
const lineas = computed(() => lineasDelDia(props.dia));
</script>

<template>
  <div class="space-y-3 text-sm">
    <p v-if="dia.nadieTrabajo" class="font-medium">Nadie trabajó.</p>
    <ul v-if="lineas.personas.length" class="space-y-0.5" aria-label="Quién vino">
      <li v-for="linea in lineas.personas" :key="linea">{{ linea }}</li>
    </ul>
    <ul v-if="lineas.labores.length" class="space-y-1" aria-label="Qué hicieron">
      <li v-for="linea in lineas.labores" :key="linea">{{ linea }}</li>
    </ul>
    <p v-if="dia.personasQueNoVe">
      Y {{ dia.personasQueNoVe }} {{ dia.personasQueNoVe === 1 ? 'persona' : 'personas' }} que usted no ve.
    </p>
  </div>
</template>
