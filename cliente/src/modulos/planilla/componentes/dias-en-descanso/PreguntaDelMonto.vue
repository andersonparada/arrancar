<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { preguntaDelMonto, problemaDeLaRespuesta } from '../../composables/dias-en-descanso/monto-del-recargo';
import { usarPreguntaDelMonto } from '../../composables/dias-en-descanso/usar-destajo';
import type { FechaConUnidadesSinSeparar } from '../../servicios/revision.api';

const props = defineProps<{ planillaId: string; fecha: FechaConUnidadesSinSeparar }>();
const emitir = defineEmits<{ cambio: [] }>();
const { respuestas, enviando, sePuede, responder } = usarPreguntaDelMonto(
  { planillaId: props.planillaId, alTerminar: () => emitir('cambio') },
  () => props.fecha,
);
const OPCIONES = [
  { valor: 'si', texto: 'Sí, es el recargo' },
  { valor: 'no', texto: 'No, es otra cosa' },
] as const;
</script>

<template>
  <form class="space-y-3 rounded-xl bg-white p-3 dark:bg-tierra-800" @submit.prevent="responder">
    <p class="font-medium">{{ formatearFecha(fecha.fecha) }} · Monto anotado en medio asueto</p>
    <fieldset v-for="persona in fecha.personas" :key="persona.trabajadorId" class="space-y-1">
      <legend>{{ persona.nombre }}: {{ preguntaDelMonto(persona) }}</legend>
      <div class="flex flex-wrap gap-x-4">
        <label v-for="opcion in OPCIONES" :key="opcion.valor" class="flex min-h-10 items-center gap-2">
          <input v-model="respuestas[persona.trabajadorId]!.esElRecargo" type="radio" :value="opcion.valor" />
          {{ opcion.texto }}
        </label>
      </div>
      <div v-if="respuestas[persona.trabajadorId]!.esElRecargo === 'si'" class="flex flex-wrap gap-2">
        <CampoTexto
          v-model="respuestas[persona.trabajadorId]!.cantidad"
          :etiqueta="`De la tarde, ${persona.nombre}`"
          modo-de-entrada="decimal"
          :error="problemaDeLaRespuesta(persona, respuestas[persona.trabajadorId]!) ?? undefined"
          class="w-44"
        />
        <CampoTexto
          v-model="respuestas[persona.trabajadorId]!.horas"
          :etiqueta="`Horas en la tarde, ${persona.nombre}`"
          modo-de-entrada="decimal"
          class="w-44"
        />
      </div>
    </fieldset>
    <BotonBase tipo="submit" :cargando="enviando" :deshabilitado="!sePuede">Responder</BotonBase>
  </form>
</template>
