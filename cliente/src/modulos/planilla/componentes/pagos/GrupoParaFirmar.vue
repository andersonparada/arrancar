<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ConstanciasElegidas, GrupoParaFirmar } from '../../composables/pagos/recibos-para-firmar';
import { NOMBRES_DE_CONSTANCIA } from '../../composables/pagos/textos-de-pagos';
import type { ConstanciaDeEntrega } from '../../servicios/pagos.tipos';

/** Las personas de un pago a quienes falta entregarles el efectivo: dos botones grandes por persona, firma o huella. */
defineProps<{ grupo: GrupoParaFirmar; elegidas: ConstanciasElegidas }>();
const emit = defineEmits<{ elegir: [reciboId: string, constancia: ConstanciaDeEntrega] }>();
const OPCIONES: ConstanciaDeEntrega[] = ['firma', 'huella'];
</script>

<template>
  <TarjetaBase class="space-y-3">
    <h2 class="font-semibold">
      Pago {{ grupo.numero }}
      <span class="text-sm font-normal text-tierra-600 dark:text-tierra-300">
        · {{ grupo.entregados }} {{ grupo.entregados === 1 ? 'entregado' : 'entregados' }}, faltan
        {{ grupo.pendientes.length }}
      </span>
    </h2>
    <ul class="space-y-3">
      <li
        v-for="recibo in grupo.pendientes"
        :key="recibo.reciboId"
        class="space-y-2 border-t border-tierra-200 pt-3 first:border-0 first:pt-0 dark:border-tierra-700"
      >
        <p class="flex items-baseline justify-between gap-3">
          <span class="min-w-0 break-words text-base font-medium">{{ recibo.nombreDelTrabajador }}</span>
          <span v-if="recibo.monto !== null" class="shrink-0 text-base tabular-nums">{{
            formatearMonto(recibo.monto)
          }}</span>
        </p>
        <div class="grid grid-cols-2 gap-2" role="group" :aria-label="`Constancia de ${recibo.nombreDelTrabajador}`">
          <button
            v-for="opcion in OPCIONES"
            :key="opcion"
            type="button"
            class="min-h-12 rounded-xl px-3 text-base font-medium ring-1"
            :class="
              elegidas[recibo.reciboId] === opcion
                ? 'bg-campo-700 text-white ring-campo-700 dark:bg-campo-600'
                : 'bg-white text-tierra-800 ring-tierra-300 dark:bg-tierra-800 dark:text-tierra-100 dark:ring-tierra-600'
            "
            :aria-pressed="elegidas[recibo.reciboId] === opcion"
            @click="emit('elegir', recibo.reciboId, opcion)"
          >
            {{ NOMBRES_DE_CONSTANCIA[opcion] }}
          </button>
        </div>
      </li>
    </ul>
  </TarjetaBase>
</template>
