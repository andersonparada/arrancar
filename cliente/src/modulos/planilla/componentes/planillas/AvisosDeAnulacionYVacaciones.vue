<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { pasosParaAnularLaPlanilla } from '../../composables/planillas/por-que-no-se-anula';
import type { usarFichaDePlanilla } from '../../composables/planillas/usar-ficha-de-planilla';
import AvisoDeVacaciones from './AvisoDeVacaciones.vue';
import AvisoParaAnular from './AvisoParaAnular.vue';

/** Lo que la ficha explica sobre la planilla: quién está de vacaciones y por qué todavía no se puede anular. */
const props = defineProps<{ ficha: ReturnType<typeof usarFichaDePlanilla> }>();
const emit = defineEmits<{ verPagos: [] }>();

const anula = usarSesion().puede('planilla.planillas.anular');
const pasos = computed(() => {
  const planilla = props.ficha.planilla.value;
  return anula && planilla ? pasosParaAnularLaPlanilla(planilla, props.ficha.pagos.value) : [];
});
</script>

<template>
  <AvisoDeVacaciones
    v-if="ficha.vacaciones.value"
    :vacaciones="ficha.vacaciones.value"
    :nombre="ficha.nombreDeLaPersona"
  />
  <AvisoParaAnular
    v-if="pasos.length"
    :pasos="pasos"
    :puede-ver-pagos="ficha.pagos.value !== null"
    @ver-pagos="emit('verPagos')"
  />
</template>
