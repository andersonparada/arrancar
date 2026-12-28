<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  avisoDelDescanso,
  ayudaDelDescanso,
  descansoDeLaFecha,
  diasQueDescansa,
  OPCIONES_DE_DESCANSO,
  pideFecha,
} from '../../composables/grupos-de-pago/descanso-del-grupo';
import type { EdicionDeGrupoDePago } from '../../composables/grupos-de-pago/edicion-de-grupo-de-pago';

/** El día de descanso del grupo o, en semanales y catorcenales, la fecha de la que sale. */
const props = defineProps<{ errores: Record<string, string>; diasDeLaSemana: number }>();
const edicion = defineModel<EdicionDeGrupoDePago>({ required: true });

const descansaPorFecha = computed(() => descansoDeLaFecha(edicion.value.fechaAncla));
const aviso = computed(() => avisoDelDescanso(edicion.value.fechaAncla, props.diasDeLaSemana));
</script>

<template>
  <div v-if="pideFecha(edicion.periodicidad)" class="space-y-1">
    <CampoTexto
      v-model="edicion.fechaAncla"
      etiqueta="Primer día de un período de pago"
      tipo="date"
      requerido
      ayuda="De él salen los períodos y el día en que empieza la semana de trabajo."
      :error="errores.fechaAncla"
    />
    <p v-if="descansaPorFecha !== null" class="text-xs text-tierra-600 dark:text-tierra-300">
      Descansa: {{ diasQueDescansa(descansaPorFecha, diasDeLaSemana) }}
    </p>
    <p v-if="aviso" class="text-xs text-trigo-700 dark:text-trigo-300" role="status">{{ aviso }}</p>
  </div>
  <CampoSelector
    v-else
    v-model="edicion.diaDeDescanso"
    etiqueta="Día de descanso"
    :opciones="OPCIONES_DE_DESCANSO"
    requerido
    :ayuda="ayudaDelDescanso(edicion.diaDeDescanso, diasDeLaSemana)"
    :error="errores.diaDeDescanso"
  />
</template>
