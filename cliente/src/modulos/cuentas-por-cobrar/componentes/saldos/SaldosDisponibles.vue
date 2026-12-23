<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { detalleDelRecibo, tituloDelRecibo } from '../../composables/saldos/edicion-de-recibo';
import type { ReciboConSaldo, SaldoAFavor } from '../../servicios/tipos-de-saldos';

/** Los recibos y las notas con saldo, cada uno con lo que se puede hacer con él. */
defineProps<{
  saldo: SaldoAFavor;
  puedeAplicar: boolean;
  puedeDevolver: boolean;
  /** Recibos que tienen facturas del otro tipo para cruzar. */
  cruzables: (recibo: ReciboConSaldo) => boolean;
  elegido: string | null;
}>();
defineEmits<{
  aplicar: [recibo: ReciboConSaldo];
  cruzar: [recibo: ReciboConSaldo];
  aplicarNota: [abonoId: string];
  devolver: [origen: string];
}>();
const FILA = 'flex flex-col gap-3 rounded-xl p-3 ring-1 ring-tierra-200 sm:flex-row sm:items-center sm:justify-between';
</script>

<template>
  <ul class="space-y-2">
    <li
      v-for="recibo in saldo.recibos"
      :key="recibo.cobroId"
      :class="[FILA, { 'bg-campo-50/50 dark:bg-campo-950/20': elegido === recibo.cobroId }]"
      class="dark:ring-tierra-700"
    >
      <div class="min-w-0">
        <p class="flex flex-wrap items-center gap-2 font-medium">
          {{ tituloDelRecibo(recibo) }}
          <InsigniaBase v-if="recibo.deControl" tono="trigo">De control</InsigniaBase>
          <InsigniaBase v-if="recibo.reservadoPara" tono="trigo">
            Anticipo del pedido {{ recibo.reservadoPara }}
          </InsigniaBase>
        </p>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ detalleDelRecibo(recibo) }}</p>
        <p class="text-sm">
          A favor: <strong>{{ formatearMonto(recibo.libre) }}</strong>
        </p>
      </div>
      <div v-if="!recibo.reservadoPara" class="flex flex-wrap gap-2">
        <BotonBase v-if="puedeAplicar" pequeno @click="$emit('aplicar', recibo)">Aplicar a facturas</BotonBase>
        <BotonBase v-if="cruzables(recibo)" variante="secundario" pequeno @click="$emit('cruzar', recibo)">
          Cruzar
        </BotonBase>
        <BotonBase v-if="puedeDevolver" variante="secundario" pequeno @click="$emit('devolver', `r:${recibo.cobroId}`)">
          Devolver
        </BotonBase>
      </div>
    </li>
    <li v-for="nota in saldo.notas" :key="nota.abonoId" :class="FILA" class="dark:ring-tierra-700">
      <div class="min-w-0">
        <p class="font-medium">{{ nota.documento }}</p>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ formatearFecha(nota.fecha) }}</p>
        <p class="text-sm">
          A favor: <strong>{{ formatearMonto(nota.libre) }}</strong>
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <BotonBase v-if="puedeAplicar" pequeno @click="$emit('aplicarNota', nota.abonoId)"
          >Aplicar a facturas</BotonBase
        >
        <BotonBase v-if="puedeDevolver" variante="secundario" pequeno @click="$emit('devolver', `n:${nota.abonoId}`)">
          Devolver
        </BotonBase>
      </div>
    </li>
  </ul>
</template>
