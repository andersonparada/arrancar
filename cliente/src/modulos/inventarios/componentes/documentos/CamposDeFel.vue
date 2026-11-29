<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';

/** La factura FEL que la empresa emitió afuera por una salida especial: serie, número y autorización. */
defineProps<{ errores: Record<string, string> }>();
const serieFel = defineModel<string>('serieFel', { required: true });
const numeroFel = defineModel<string>('numeroFel', { required: true });
const autorizacionFel = defineModel<string>('autorizacionFel', { required: true });
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-3">
    <CampoTexto v-model="serieFel" etiqueta="Serie" sin-correccion :error="errores.serieFel" />
    <CampoTexto v-model="numeroFel" etiqueta="Número de la factura" sin-correccion :error="errores.numeroFel" />
    <CampoTexto
      v-model="autorizacionFel"
      etiqueta="Autorización"
      sin-correccion
      ayuda="El código largo que aparece en la factura."
      :error="errores.autorizacionFel"
    />
  </div>
</template>
