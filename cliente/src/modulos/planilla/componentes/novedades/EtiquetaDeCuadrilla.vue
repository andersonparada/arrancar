<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

/** Lo que salió de repartir una jornada no se edita aquí: lleva a su jornada a quien puede verla. */
const props = defineProps<{ jornadaId: string }>();
const sesion = usarSesion();
const veJornadas = computed(() => sesion.puede('planilla.jornadas-de-cuadrilla.ver'));
const destino = computed(() => ({ name: 'planilla.jornadas.ficha', params: { jornadaId: props.jornadaId } }));
</script>

<template>
  <component
    :is="veJornadas ? RouterLink : 'span'"
    :to="veJornadas ? destino : undefined"
    class="inline-flex min-h-6 items-center rounded-full focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
    :aria-label="veJornadas ? 'Cuadrilla: ver la jornada para corregirla' : undefined"
  >
    <InsigniaBase tono="trigo">Cuadrilla</InsigniaBase>
  </component>
</template>
