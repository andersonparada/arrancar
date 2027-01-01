<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { FichaDeDocumento } from '../../servicios/documentos.api';
import { notaDeMesCerrado } from '../../composables/documentos/detalles-de-documento';
import { explicacionesDeAcciones } from '../../composables/documentos/reglas-de-baja-de-documento';

/** Bajo el encabezado: qué se puede hacer con el documento y, si se registró con su mes cerrado, dónde quedó. */
const props = defineProps<{ ficha: FichaDeDocumento }>();

const sesion = usarSesion();
const explicaciones = computed(() => explicacionesDeAcciones(props.ficha, sesion.moduloActivo('cuentas-por-cobrar')));
const mesCerrado = computed(() => notaDeMesCerrado(props.ficha));
</script>

<template>
  <p v-if="mesCerrado" class="text-sm font-medium text-amber-700 dark:text-amber-400">{{ mesCerrado }}</p>
  <p v-for="explicacion in explicaciones" :key="explicacion" class="text-sm text-tierra-600 dark:text-tierra-300">
    {{ explicacion }}
  </p>
</template>
