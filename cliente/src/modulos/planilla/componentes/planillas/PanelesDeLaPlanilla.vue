<script setup lang="ts">
import { esDePrestacionAnual } from '../../composables/planillas/detalles-de-planilla';
import PagosDeLaPlanilla from '../pagos/PagosDeLaPlanilla.vue';
import type { usarFichaDePlanilla } from '../../composables/planillas/usar-ficha-de-planilla';
import AvisosDeLaPlanilla from './AvisosDeLaPlanilla.vue';
import ComputosDelFiniquito from './ComputosDelFiniquito.vue';
import CostoDeLaPlanilla from './CostoDeLaPlanilla.vue';
import JornadasSinRepartir from './JornadasSinRepartir.vue';
import NovedadesDeLaPlanilla from './NovedadesDeLaPlanilla.vue';
import RecibosDeLaPlanilla from './RecibosDeLaPlanilla.vue';

/** El contenido de la pestaña elegida de la ficha: recibos, novedades, avisos, pagos, cómputo del finiquito, jornadas de cuadrilla o costo. */
const props = defineProps<{ ficha: ReturnType<typeof usarFichaDePlanilla>; pestana: string }>();
const { planilla, acciones } = props.ficha;
</script>

<template>
  <div v-if="planilla && acciones" role="tabpanel">
    <RecibosDeLaPlanilla
      v-if="pestana === 'recibos'"
      :recibos="ficha.recibos.value"
      :estado="planilla.estado"
      :puede-ajustar="ficha.puedeAjustar.value"
      :puede-constancia="ficha.puedeImprimirConstancias.value"
      :puede-imprimir-recibos="ficha.puedeImprimirRecibos.value"
      :imprimiendo="ficha.imprimiendo.value"
      :detalles="ficha.detalles.value"
      :etiquetas="ficha.etiquetas.value"
      :de-vacaciones="planilla.tipo === 'vacaciones'"
      :faltas="ficha.faltas.value"
      :de-prestacion="esDePrestacionAnual(planilla.tipo)"
      @justificar="ficha.justificacion.abrir"
      @ajustar="(recibo, linea) => ficha.ajuste.abrir(ficha.abrirAjuste(recibo, linea))"
      @constancia="ficha.imprimirConstancias"
      @imprimir-recibos="ficha.imprimirRecibos"
    />
    <NovedadesDeLaPlanilla
      v-else-if="pestana === 'novedades'"
      :planilla-id="planilla.id"
      :novedades="ficha.novedades.value"
      :nombre-de-la-persona="ficha.nombreDeLaPersona"
      :puede-capturar="acciones.capturarNovedades"
      :puede-anular="ficha.puedeAnularNovedades.value"
      :puede-pagar-prestaciones="ficha.puedeAnularNovedades.value && ficha.pagoDePrestacion.puede.value"
      :puede-anotar-descanso="acciones.capturarNovedades && ficha.trabajoEnDescanso.puede.value"
      :puede-anotar-comision="acciones.capturarNovedades && ficha.comision.puede.value"
      :excel="ficha.excelDeNovedades"
      :ve-montos="ficha.veMontos"
      @anular="ficha.anulacionDeNovedad.anular"
      @justificar="(falta) => ficha.justificacion.abrir(falta, ficha.nombreDeLaPersona(falta.trabajadorId))"
      @pagar-prestacion="ficha.pagoDePrestacion.abrir"
      @anotar-descanso="ficha.trabajoEnDescanso.abrir"
      @anotar-comision="ficha.comision.abrir"
    />
    <AvisosDeLaPlanilla
      v-else-if="pestana === 'avisos'"
      :avisos="ficha.avisos.value"
      :calculada="planilla.estado !== 'borrador'"
    />
    <PagosDeLaPlanilla
      v-else-if="pestana === 'pagos'"
      :planilla-id="planilla.id"
      :pagos="ficha.pagos.value ?? []"
      :por-pagar="ficha.porPagar.value"
      :puede-pagar="ficha.puedePagar.value"
    />
    <ComputosDelFiniquito
      v-else-if="pestana === 'computo'"
      :recibos="ficha.recibos.value"
      :computos="ficha.computos.value ?? []"
      :estado="planilla.estado"
    />
    <JornadasSinRepartir v-else-if="pestana === 'jornadas' && ficha.jornadas.value" :datos="ficha.jornadas.value" />
    <CostoDeLaPlanilla
      v-else
      :costo="ficha.costo.value"
      :ve-montos="ficha.veMontos"
      :calculada="planilla.estado !== 'borrador'"
    />
  </div>
</template>
