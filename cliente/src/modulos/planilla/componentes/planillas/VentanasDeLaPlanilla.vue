<script setup lang="ts">
import VentanaDeJustificacion from '../faltas/VentanaDeJustificacion.vue';
import VentanaDeComision from '../novedades/VentanaDeComision.vue';
import VentanaDePagoDePrestacion from '../novedades/VentanaDePagoDePrestacion.vue';
import VentanaDeTrabajoEnDescanso from '../novedades/VentanaDeTrabajoEnDescanso.vue';
import { numeroDePlanilla } from '../../composables/planillas/edicion-de-planilla';
import type { usarFichaDePlanilla } from '../../composables/planillas/usar-ficha-de-planilla';
import VentanaDeAjusteDeLinea from './VentanaDeAjusteDeLinea.vue';
import VentanaDeAnulacion from './VentanaDeAnulacion.vue';
import VentanaDeAprobacion from './VentanaDeAprobacion.vue';

/** Las ventanas que cambian la planilla: aprobar, anular, ajustar una línea, registrar el pago de aguinaldo o Bono 14 y el trabajo en descanso. */
const props = defineProps<{ ficha: ReturnType<typeof usarFichaDePlanilla> }>();
const { planilla, recibos, cambios, jornadas, revision, aprobacion, anulacion, ajuste, avisosDeEmbargos } = props.ficha;
const pago = props.ficha.pagoDePrestacion;
const descanso = props.ficha.trabajoEnDescanso;
const comision = props.ficha.comision;
</script>

<template>
  <template v-if="planilla">
    <VentanaDeJustificacion :justificacion="ficha.justificacion" />
    <VentanaDeAprobacion
      v-model="aprobacion.edicion.value"
      :planilla="planilla"
      :recibos="recibos.length"
      :cambios="cambios"
      :jornadas="jornadas"
      :revision="revision"
      :avisos-de-embargos="avisosDeEmbargos"
      :en-descanso="ficha.enDescanso.value"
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
    <VentanaDeComision
      v-model="comision.edicion.value"
      :errores="comision.errores.value"
      :enviando="comision.enviando.value"
      :personas="comision.personas.value"
      :conceptos="comision.conceptos.value"
      :por-pagar="comision.porPagar.value"
      @cerrar="comision.cerrar"
      @guardar="comision.guardar"
    />
    <VentanaDeTrabajoEnDescanso
      v-model="descanso.edicion.value"
      :personas="descanso.personas.value"
      :conceptos-por-unidad="descanso.porUnidad.value"
      :errores="descanso.errores.value"
      :rechazos="descanso.rechazos.value"
      :enviando="descanso.enviando.value"
      :desde="planilla.desde"
      :hasta="planilla.hasta"
      @cerrar="descanso.cerrar"
      @guardar="descanso.guardar"
    />
  </template>
</template>
