<script setup lang="ts">
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import type { NumeracionDeForma } from '../../servicios/formas.api';

/** Las numeraciones de una forma ya creada, solo para verlas: se administran en su propia pantalla. */
defineProps<{ prefijo: string | null; numeraciones: NumeracionDeForma[] }>();
</script>

<template>
  <section class="space-y-2 rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800" aria-label="Numeración">
    <p>
      Numeración general:
      <strong v-if="prefijo">{{ prefijo }}</strong>
      <span v-else>sin numeración activa</span>
    </p>
    <ul v-if="numeraciones.length" class="space-y-1">
      <li v-for="numeracion in numeraciones" :key="numeracion.id" class="flex items-center justify-between gap-2">
        <span class="min-w-0 truncate">{{ numeracion.nombre }} · {{ numeracion.prefijo }}</span>
        <InsigniaBase v-if="!numeracion.activa" tono="rojo">Inactiva</InsigniaBase>
      </li>
    </ul>
    <RouterLink
      v-permiso="'cuentas-por-cobrar.numeraciones.ver'"
      :to="{ name: 'cuentas-por-cobrar.numeraciones' }"
      class="font-medium text-campo-700 underline underline-offset-2 dark:text-campo-300"
    >
      Administrar numeraciones
    </RouterLink>
  </section>
</template>
