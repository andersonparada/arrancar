<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha, formatearMonto, formatearTipoDeCambio } from '@/modulos/core/utilidades/formato';
import { deCentavos } from '../../composables/diferencial/etiquetas-del-diferencial';
import { motivosDe } from '../../composables/por-revisar/etiquetas-por-revisar';
import type { OperacionPorRevisar } from '../../servicios/diferencial.api';
import MontoConSigno from '../diferencial/MontoConSigno.vue';

/** Una operación con el tipo de cambio por revisar: lo guardado, lo vigente hoy y lo que cambiaría en quetzales. */
defineProps<{ operacion: OperacionPorRevisar }>();
</script>

<template>
  <article class="rounded-xl bg-white p-3 ring-1 ring-tierra-200 dark:bg-tierra-800 dark:ring-tierra-700">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <RouterLink
          v-if="operacion.ruta"
          :to="operacion.ruta"
          class="font-medium text-campo-700 underline dark:text-campo-300"
        >
          {{ operacion.descripcion }}
        </RouterLink>
        <p v-else class="font-medium">{{ operacion.descripcion }}</p>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ formatearFecha(operacion.fecha) }}</p>
      </div>
      <InsigniaBase tono="trigo">{{ operacion.moneda }}</InsigniaBase>
    </div>
    <dl class="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm lg:grid-cols-4">
      <div>
        <dt class="text-tierra-600 dark:text-tierra-300">Monto</dt>
        <dd class="tabular-nums">
          {{ formatearMonto(deCentavos(operacion.montoEnMonedaCentavos), operacion.moneda) }}
        </dd>
      </div>
      <div>
        <dt class="text-tierra-600 dark:text-tierra-300">
          Tipo usado (del {{ formatearFecha(operacion.fechaDelTipoDeCambio) }})
        </dt>
        <dd class="tabular-nums">Q {{ formatearTipoDeCambio(operacion.tipoDeCambio) }}</dd>
      </div>
      <div>
        <dt class="text-tierra-600 dark:text-tierra-300">Tipo vigente hoy</dt>
        <dd class="tabular-nums">
          {{ operacion.tipoVigente ? `Q ${formatearTipoDeCambio(operacion.tipoVigente)}` : '—' }}
        </dd>
      </div>
      <div>
        <dt class="text-tierra-600 dark:text-tierra-300">Diferencia en quetzales</dt>
        <dd v-if="operacion.diferenciaEnQuetzalesCentavos !== null">
          <MontoConSigno :centavos="operacion.diferenciaEnQuetzalesCentavos" />
        </dd>
        <dd v-else>—</dd>
      </div>
    </dl>
    <ul class="mt-2 space-y-0.5 text-xs text-tierra-600 dark:text-tierra-300">
      <li v-for="motivo in motivosDe(operacion)" :key="motivo">{{ motivo }}</li>
    </ul>
  </article>
</template>
