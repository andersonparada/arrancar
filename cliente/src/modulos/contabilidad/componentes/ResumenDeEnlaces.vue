<script setup lang="ts">
import { computed } from 'vue';
import { CheckCircle2, TriangleAlert } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { resumenDeEnlaces, type PendientesDeEnlaces } from '../composables/edicion-de-enlaces';

/** Cuántas cuentas faltan y, si hay movimientos detenidos por eso, el camino para verlos. */
const props = defineProps<{ pendientes: PendientesDeEnlaces; esperando: number }>();
const puedeReprocesar = usarSesion().puede('contabilidad.hechos.reprocesar');
const falta = computed(() => props.pendientes.hacenFalta > 0 || props.esperando > 0);
</script>

<template>
  <div class="mb-4 space-y-2">
    <p
      class="flex items-center gap-2 rounded-lg px-3 py-2 text-sm"
      :class="
        falta
          ? 'bg-trigo-300/30 text-tierra-900 dark:bg-trigo-500/20 dark:text-trigo-300'
          : 'bg-campo-100 text-campo-900 dark:bg-campo-900 dark:text-campo-100'
      "
      role="status"
    >
      <component :is="falta ? TriangleAlert : CheckCircle2" class="size-4 shrink-0" aria-hidden="true" />
      <span>{{ resumenDeEnlaces(pendientes) }}</span>
    </p>
    <p v-if="esperando > 0" class="text-sm font-medium" role="status">
      Hay {{ esperando }} {{ esperando === 1 ? 'movimiento esperando' : 'movimientos esperando' }} una cuenta.
      <RouterLink
        :to="{ name: 'contabilidad.reportes.hechos', query: { codigo: 'falta_enlace' } }"
        class="text-campo-700 underline dark:text-campo-300"
      >
        Vea cuáles
      </RouterLink>
      <span v-if="puedeReprocesar"> Con la cuenta ya elegida, pulse allí «Volver a procesar».</span>
    </p>
  </div>
</template>
