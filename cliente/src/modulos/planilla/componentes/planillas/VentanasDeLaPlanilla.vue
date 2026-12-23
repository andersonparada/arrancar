<script setup lang="ts">
import VentanaDePagoDePrestacion from '../novedades/VentanaDePagoDePrestacion.vue';
import { numeroDePlanilla } from '../../composables/planillas/edicion-de-planilla';
import type { usarFichaDePlanilla } from '../../composables/planillas/usar-ficha-de-planilla';
import VentanaDeAjusteDeLinea from './VentanaDeAjusteDeLinea.vue';
import VentanaDeAnulacion from './VentanaDeAnulacion.vue';
import VentanaDeAprobacion from './VentanaDeAprobacion.vue';

/** Las ventanas que cambian la planilla: aprobar, anular, ajustar una línea y registrar el pago de aguinaldo o Bono 14. */
const props = defineProps<{ ficha: ReturnType<typeof usarFichaDePlanilla> }>();
const { planilla, recibos, cambios, jornadas, aprobacion, anulacion, ajuste, avisosDeEmbargos } = props.ficha;
const pago = props.ficha.pagoDePrestacion;
</script>

<template>
  <template v-if="planilla">
    <VentanaDeAprobacion
      v-model="aprobacion.edicion.value"
      :planilla="planilla"
      :recibos="recibos.length"
      :cambios="cambios"
      :jornadas="jornadas"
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
    <VentanaDePagoDePrestacion
      v-model="pago.edicion.value"
      :errores="pago.errores.value"
      :enviando="pago.enviando.value"
      :personas="pago.personas.value"
      :conceptos="pago.conceptos.value"
      :avisos="pago.avisos.value"
      @cerrar="pago.cerrar"
      @guardar="pago.guardar"
    />
  </template>
</template>
