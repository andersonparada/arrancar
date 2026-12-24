<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  opcionesDeRegreso,
  pideReferencia,
  type PreguntaDeRegreso,
  type RespuestaDeRegreso,
} from '../composables/regreso-del-dinero';

/** Con qué se regresó el dinero de cada pago de una venta sin caja. */
defineProps<{ preguntas: PreguntaDeRegreso[]; conBancos: boolean }>();
const respuestas = defineModel<Record<string, RespuestaDeRegreso>>({ required: true });
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-medium">¿Con qué se regresó el dinero?</legend>
    <template v-for="pregunta in preguntas" :key="pregunta.clave">
      <template v-if="respuestas[pregunta.clave]">
        <CampoSelector
          v-model="respuestas[pregunta.clave]!.devueltoCon"
          :etiqueta="pregunta.titulo"
          :opciones="opcionesDeRegreso(pregunta, conBancos)"
          requerido
        />
        <CampoTexto
          v-if="pideReferencia(respuestas[pregunta.clave]!.devueltoCon)"
          v-model="respuestas[pregunta.clave]!.referencia"
          etiqueta="Referencia de la devolución"
          requerido
        />
      </template>
    </template>
  </fieldset>
</template>
