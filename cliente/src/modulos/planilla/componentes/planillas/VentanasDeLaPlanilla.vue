<script setup lang="ts">
import { numeroDePlanilla } from '../../composables/planillas/edicion-de-planilla';
import type { usarFichaDePlanilla } from '../../composables/planillas/usar-ficha-de-planilla';
import VentanaDeAjusteDeLinea from './VentanaDeAjusteDeLinea.vue';
import VentanaDeAnulacion from './VentanaDeAnulacion.vue';
import VentanaDeAprobacion from './VentanaDeAprobacion.vue';

/** Las ventanas que cambian la planilla: aprobar, anular y ajustar una línea. */
const props = defineProps<{ ficha: ReturnType<typeof usarFichaDePlanilla> }>();
const { planilla, recibos, cambios, aprobacion, anulacion, ajuste, avisosDeEmbargos } = props.ficha;
</script>

<template>
  <template v-if="planilla">
    <VentanaDeAprobacion
      v-model="aprobacion.edicion.value"
      :planilla="planilla"
      :recibos="recibos.length"
      :cambios="cambios"
      :avisos-de-embargos="avisosDeEmbargos"
      :pedidos="aprobacion.pedidos.value"
      :errores="aprobacion.errores.value"
      :enviando="aprobacion.enviando.value"
      @cerrar="aprobacion.cerrar"
      @guardar="aprobacion.guardar"
    />
    <VentanaDeAnulacion
      v-model="anulacion.edicion.value"
      :numero="numeroDePlanilla(planilla)"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      @cerrar="anulacion.cerrar"
      @guardar="anulacion.guardar"
    />
    <VentanaDeAjusteDeLinea
      v-model="ajuste.edicion.value"
      :errores="ajuste.errores.value"
      :enviando="ajuste.enviando.value"
      @cerrar="ajuste.cerrar"
      @guardar="ajuste.guardar"
    />
  </template>
</template>
