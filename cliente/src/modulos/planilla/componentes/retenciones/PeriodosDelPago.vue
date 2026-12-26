<script setup lang="ts">
import { computed } from 'vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  opcionesDePartes,
  type EdicionDePagoDeRetencion,
  type PartesPorPagar,
} from '../../composables/retenciones/edicion-de-pago-de-retencion';
import { porQueEstaFrenado } from '../../composables/retenciones/textos-de-retenciones';

/** Qué períodos y qué partes entran en el pago, y lo que queda frenado. */
const edicion = defineModel<EdicionDePagoDeRetencion>({ required: true });
const NOMBRES: Record<PartesPorPagar, string> = {
  ambas: 'Lo libre y lo liberado',
  libre: 'Solo lo que no está en disputa',
  liberado: 'Solo lo liberado',
};
const partes = computed(() => opcionesDePartes(edicion.value.lineas));
</script>

<template>
  <div class="space-y-3 text-sm">
    <fieldset v-if="partes.length > 1" class="space-y-1">
      <legend class="font-medium">Qué va a pagar</legend>
      <label v-for="parte in partes" :key="parte" class="flex gap-2">
        <input v-model="edicion.partes" type="radio" :value="parte" />
        {{ NOMBRES[parte] }}
      </label>
    </fieldset>
    <fieldset class="space-y-2">
      <legend class="font-medium">Períodos</legend>
      <label v-for="traslado in edicion.traslados" :key="traslado.autorizacionId" class="flex items-start gap-2">
        <input v-model="edicion.elegidas" type="checkbox" class="mt-1" :value="traslado.autorizacionId" />
        <span class="min-w-0 wrap-break-word">
          {{ traslado.trabajador.nombre }}, del {{ formatearFecha(traslado.periodoDesde) }} al
          {{ formatearFecha(traslado.periodoHasta) }}: por pagar {{ formatearMonto(traslado.porPagar) }}
          <span class="block">Viene de la orden {{ traslado.referenciaDeOrigen }}.</span>
        </span>
      </label>
      <p v-if="!edicion.lineas.length && !edicion.traslados.length" role="status">
        Ya no hay nada que pagar aquí: cambió desde que abrió la lista.
      </p>
      <label v-for="linea in edicion.lineas" :key="linea.lineaId" class="flex items-start gap-2">
        <input v-model="edicion.elegidas" type="checkbox" class="mt-1" :value="linea.lineaId" />
        <span class="min-w-0 wrap-break-word">
          {{ linea.trabajador.nombre }}, del {{ formatearFecha(linea.periodoDesde) }} al
          {{ formatearFecha(linea.periodoHasta) }}: por pagar {{ formatearMonto(linea.porPagar) }}
          <span v-if="porQueEstaFrenado(linea).length" class="block text-amber-800 dark:text-amber-200">
            Queda frenado {{ formatearMonto(linea.frenado) }}. {{ porQueEstaFrenado(linea).join(' ') }}
          </span>
        </span>
      </label>
    </fieldset>
  </div>
</template>
