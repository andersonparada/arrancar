<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import ListaDeAyuda from '@/modulos/core/componentes/ListaDeAyuda.vue';
import { AYUDA_DE_APERTURA_POR_REGULARIZAR } from '@/modulos/core/utilidades/ayuda-de-apertura-por-regularizar';

/** Para el contador: cómo se salda lo que queda en «Apertura por regularizar» (solo con Contabilidad activa). */
const sesion = usarSesion();
const aplica = computed(() => sesion.moduloActivo('contabilidad'));
</script>

<template>
  <details v-if="aplica" class="text-sm text-tierra-700 dark:text-tierra-200">
    <summary class="cursor-pointer font-medium">Para su contador: cómo se salda «Apertura por regularizar»</summary>
    <ListaDeAyuda :ayuda="AYUDA_DE_APERTURA_POR_REGULARIZAR" class="mt-2" />
  </details>
</template>
