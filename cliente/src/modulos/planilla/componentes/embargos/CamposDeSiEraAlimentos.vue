<script setup lang="ts">
import { formatearTexto } from '@/modulos/core/utilidades/formato';
import { EL_JUEZ_CAMBIO_LA_CLASE } from '../../composables/embargos/correccion-de-clase';
import type { VentanaDeCorreccion } from '../../composables/embargos/usar-correccion-de-la-orden';
import CamposDeAlimentos from '../descuentos/CamposDeAlimentos.vue';
import FaltanteDeAlimentos from './FaltanteDeAlimentos.vue';

/** Un embargo común que era una pensión: se pregunta qué pasó y lo que dice el oficio de alimentos. */
defineProps<{ errores: Record<string, string> }>();
const ventana = defineModel<VentanaDeCorreccion>({ required: true });
const PREGUNTAS = [
  { valor: 'siempre' as const, texto: 'El oficio siempre dijo que era pensión: me equivoqué al registrarlo' },
  { valor: 'juez' as const, texto: 'El juez lo cambió después' },
];
const RESPUESTAS = [
  { valor: 'si' as const, texto: 'Sí' },
  { valor: 'no' as const, texto: 'No' },
];
</script>

<template>
  <div class="space-y-3 text-sm">
    <fieldset class="space-y-1">
      <legend class="font-semibold">¿El oficio siempre dijo que era pensión, o el juez lo cambió?</legend>
      <label v-for="pregunta in PREGUNTAS" :key="pregunta.valor" class="flex min-h-11 items-center gap-2">
        <input v-model="ventana.quePaso" type="radio" name="que-paso" class="size-4" :value="pregunta.valor" />
        {{ pregunta.texto }}
      </label>
    </fieldset>
    <p v-if="ventana.quePaso === 'juez'" class="rounded-xl bg-trigo-300/30 p-3 dark:bg-trigo-500/10">
      {{ EL_JUEZ_CAMBIO_LA_CLASE }}
    </p>
    <p v-else-if="errores.quePaso" class="text-red-600" role="alert">{{ errores.quePaso }}</p>
    <template v-if="ventana.quePaso === 'siempre'">
      <p class="rounded-xl bg-trigo-300/30 p-3 dark:bg-trigo-500/10">
        Desde la próxima planilla se podrá retener más. Lo ya retenido queda para la pensión. Lo que faltó antes no se
        le cobra al trabajador. Solo se puede si es la única orden de embargo de la persona.
      </p>
      <p class="wrap-break-word">
        Compare con el oficio: juzgado {{ formatearTexto(ventana.descuento.juzgado) }}, expediente
        {{ formatearTexto(ventana.descuento.expediente) }}, oficio
        {{ formatearTexto(ventana.descuento.orden?.oficioNumero) }}.
      </p>
      <p v-if="ventana.descuento.estado === 'terminado' && ventana.descuento.montoTotal" role="alert">
        La orden se cerró al cubrir su total. Si el oficio no dice ese total, corrija también «Lo que se retiene».
      </p>
      <CamposDeAlimentos v-model="ventana.edicion" :errores="errores" />
      <fieldset class="space-y-1">
        <legend class="font-semibold">¿El oficio dice que también se tome de la indemnización?</legend>
        <p class="text-tierra-600 dark:text-tierra-300">Si no lo dice, responda «No».</p>
        <label v-for="respuesta in RESPUESTAS" :key="respuesta.valor" class="flex min-h-11 items-center gap-2">
          <input
            v-model="ventana.indemnizacion"
            type="radio"
            name="indemnizacion"
            class="size-4"
            :value="respuesta.valor"
          />
          {{ respuesta.texto }}
        </label>
        <p v-if="errores.indemnizacion" class="text-red-600" role="alert">{{ errores.indemnizacion }}</p>
      </fieldset>
      <FaltanteDeAlimentos
        v-if="ventana.indemnizacion"
        :descuento-id="ventana.descuento.id"
        :alimentos-atrasados-desde="ventana.edicion.alimentosAtrasadosDesde || undefined"
        :indemnizacion="ventana.indemnizacion"
      />
    </template>
  </div>
</template>
