<script setup lang="ts">
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_CLASE, NOMBRES_DE_ESTADO } from '../../composables/descuentos/textos-de-descuentos';
import { loQueSeRetiene } from '../../composables/embargos/detalles-de-autorizacion';
import type { Descuento } from '../../servicios/descuentos.tipos';

/** Las demás órdenes de embargo de la persona, de cualquier estado. */
defineProps<{ ordenes: Descuento[] }>();
</script>

<template>
  <section class="space-y-2">
    <h3 class="font-semibold">Otras órdenes de la persona</h3>
    <p v-if="!ordenes.length" class="text-tierra-600 dark:text-tierra-300">No tiene otras.</p>
    <ul v-else class="space-y-2">
      <li
        v-for="orden in ordenes"
        :key="orden.id"
        class="rounded-lg border border-tierra-200 p-2 dark:border-tierra-700"
      >
        <p class="font-medium">{{ NOMBRES_DE_CLASE[orden.clase] }} · {{ NOMBRES_DE_ESTADO[orden.estado] }}</p>
        <p class="wrap-break-word text-tierra-600 dark:text-tierra-300">
          Expediente {{ orden.expediente ?? '—' }} · recibida el {{ formatearFecha(orden.fechaDeNotificacion) }} ·
          {{ loQueSeRetiene(orden) }}
        </p>
      </li>
    </ul>
  </section>
</template>
