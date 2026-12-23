<script setup lang="ts">
import { computed } from 'vue';
import { Printer } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { pagosDelTurno } from '../../composables/pagos-en-caja/textos-del-pago';
import type { ReciboDeCobro } from '../../servicios/tipos-de-cobros';

/** Lo ya cobrado en este turno, para reimprimir sus recibos. */
const props = defineProps<{ recibos: ReciboDeCobro[]; fallo: boolean }>();
defineEmits<{ reintentar: [] }>();
const pagos = computed(() => pagosDelTurno(props.recibos));
</script>

<template>
  <section aria-labelledby="titulo-de-pagos-del-turno" class="space-y-2">
    <h2 id="titulo-de-pagos-del-turno" class="font-semibold">Pagos recibidos en este turno</h2>
    <p v-if="fallo" class="text-sm text-red-700 dark:text-red-400" role="alert">
      No se pudieron traer los pagos del turno.
      <button type="button" class="font-medium underline" @click="$emit('reintentar')">Volver a traerlos</button>
    </p>
    <p v-else-if="pagos.length === 0" class="text-sm text-tierra-600 dark:text-tierra-300">
      Todavía no ha recibido pagos en este turno.
    </p>
    <ul
      v-else
      class="divide-y divide-tierra-200 rounded-xl ring-1 ring-tierra-200 dark:divide-tierra-700 dark:ring-tierra-700"
    >
      <li
        v-for="pago in pagos"
        :key="pago.cobroId"
        class="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
      >
        <span class="min-w-0 break-words">
          {{ pago.clienteNombre }} · No. {{ pago.numeros }}
          <InsigniaBase v-if="pago.anulado" tono="rojo">Anulado</InsigniaBase>
        </span>
        <span class="flex items-center gap-3">
          <strong class="tabular-nums">{{ formatearMonto(centavosATexto(pago.montoCentavos)) }}</strong>
          <RouterLink
            :to="{ name: 'cuentas-por-cobrar.cobro-en-caja.recibos', params: { cobroId: pago.cobroId } }"
            class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium text-campo-700 hover:bg-tierra-100 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300 dark:hover:bg-tierra-800"
          >
            <Printer class="size-4" aria-hidden="true" />
            Imprimir<span class="sr-only"> recibos {{ pago.numeros }}</span>
          </RouterLink>
        </span>
      </li>
    </ul>
  </section>
</template>
