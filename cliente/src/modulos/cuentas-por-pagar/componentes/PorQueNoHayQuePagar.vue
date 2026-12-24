<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { NADA_DETENIDO } from '../composables/pagos/por-que-no-hay-que-pagar';
import { usarPorQueNoHayQuePagar } from '../composables/pagos/usar-por-que-no-hay-que-pagar';

/** Cuando no hay a quién pagar, dice en qué paso se quedaron los documentos y lleva allá. */
const { puedeVer, motivos, nadaDetenido } = usarPorQueNoHayQuePagar();
</script>

<template>
  <div class="space-y-1 text-sm text-tierra-600 dark:text-tierra-300">
    <p>Ningún proveedor tiene documentos autorizados por pagar.</p>
    <p v-if="!puedeVer">Autorícelos en Documentos por pagar y entréguelos en una contraseña.</p>
    <p v-if="nadaDetenido">{{ NADA_DETENIDO }}</p>
    <p v-for="motivo in motivos" :key="motivo.texto">
      {{ motivo.texto }}
      <RouterLink v-if="motivo.enlace" :to="motivo.enlace.destino" class="font-medium underline">
        {{ motivo.enlace.texto }}
      </RouterLink>
    </p>
  </div>
</template>
