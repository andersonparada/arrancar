<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { comoReactivar, textoDelInactivo } from '../../composables/ventas/conceptos-de-su-factura';
import type { ConceptoInactivo } from '../../servicios/su-factura.api';

/** Lo vendido con un concepto que hoy está inactivo: se dice al abrir, antes de escribir la factura. */
defineProps<{ inactivos: ConceptoInactivo[] }>();
const sesion = usarSesion();
const puedeEditar = computed(
  () =>
    sesion.puede('libro-de-ventas.conceptos-de-ingreso.ver') &&
    sesion.puede('libro-de-ventas.conceptos-de-ingreso.editar'),
);
</script>

<template>
  <div
    v-if="inactivos.length"
    role="alert"
    class="space-y-1 rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
  >
    <p v-for="inactivo in inactivos" :key="inactivo.conceptoId">{{ textoDelInactivo(inactivo) }}</p>
    <p>{{ comoReactivar(puedeEditar) }}</p>
    <RouterLink
      v-if="puedeEditar"
      to="/libro-de-ventas/conceptos-de-ingreso"
      class="inline-flex min-h-11 items-center font-medium underline"
    >
      Ir a Conceptos de ingreso
    </RouterLink>
  </div>
</template>
