<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { numeroDePlanilla } from '../../composables/planillas/edicion-de-planilla';
import type { Planilla } from '../../servicios/planillas.api';

/** Las planillas aprobadas: cada una lleva a pagar eligiendo ya este retiro, para repartir el efectivo entre sus recibos. */
defineProps<{ retiroId: string; planillas: Planilla[]; nombreDelGrupo: (id: string) => string }>();
</script>

<template>
  <TarjetaBase>
    <h2 class="font-semibold">Repartir el efectivo</h2>
    <p v-if="!planillas.length" class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
      No hay planillas aprobadas con recibos por pagar. Apruebe una planilla para poder repartir.
    </p>
    <template v-else>
      <p class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
        Elija la planilla cuyos recibos se pagan con este retiro.
      </p>
      <ul class="mt-3 divide-y divide-tierra-200 dark:divide-tierra-700">
        <li v-for="planilla in planillas" :key="planilla.id">
          <RouterLink
            :to="{ name: 'planilla.planillas.pagar', params: { planillaId: planilla.id }, query: { retiro: retiroId } }"
            class="flex items-center justify-between gap-3 py-3 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
          >
            <span class="min-w-0">
              <span class="block truncate font-medium"
                >Planilla {{ numeroDePlanilla(planilla) }} · {{ nombreDelGrupo(planilla.grupoDePagoId) }}</span
              >
              <span class="block text-sm text-tierra-600 dark:text-tierra-300"
                >Se paga el {{ formatearFecha(planilla.fechaDePago) }}</span
              >
            </span>
            <ChevronRight class="size-4 shrink-0 text-tierra-400" aria-hidden="true" />
          </RouterLink>
        </li>
      </ul>
    </template>
  </TarjetaBase>
</template>
