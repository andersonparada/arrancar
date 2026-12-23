<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { RespuestaDeMercaderia } from '../composables/mercaderia-de-anulacion';

/** El soporte escrito, obligatorio, y a quién se le entregó. */
const respuesta = defineModel<RespuestaDeMercaderia>({ required: true });
</script>

<template>
  <div class="space-y-3">
    <CampoTexto
      v-model="respuesta.soporte"
      etiqueta="Soporte"
      :longitud-maxima="150"
      ayuda="El documento que lo respalda: un vale, una carta o una nota de entrega."
      requerido
    />
    <CampoTexto v-model="respuesta.entregadoA" etiqueta="Entregado a (opcional)" :longitud-maxima="150" />
  </div>
</template>
