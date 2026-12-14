<script setup lang="ts">
import { computed } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  disponibleDeCredito,
  esTarjeta,
  rotuloDeSaldo,
  saldoPorPagar,
} from '../../composables/cuentas-bancarias/tarjeta-de-credito';
import type { CuentaBancaria } from '../../servicios/cuentas-bancarias.api';

/**
 * El saldo de una cuenta. En una tarjeta de crédito (un pasivo) se rotula «Saldo por pagar», sale positivo lo que se
 * debe y se agrega lo que queda del límite; con `grande` es el de la ficha.
 */
const props = defineProps<{ cuenta: CuentaBancaria; grande?: boolean }>();
const tarjeta = computed(() => esTarjeta(props.cuenta));
const monto = computed(() => (tarjeta.value ? saldoPorPagar(props.cuenta.saldo) : props.cuenta.saldo));
const disponible = computed(() => (tarjeta.value ? disponibleDeCredito(props.cuenta) : null));
</script>

<template>
  <div>
    <p class="text-xs text-tierra-500">{{ rotuloDeSaldo(cuenta.tipo, cuenta.saldo) }}</p>
    <p :class="grande ? 'text-2xl font-semibold' : 'text-sm font-semibold text-tierra-700 dark:text-tierra-200'">
      {{ formatearMonto(monto, cuenta.moneda) }}
    </p>
    <p v-if="disponible !== null" class="text-xs text-tierra-500">
      Disponible de crédito: {{ formatearMonto(disponible, cuenta.moneda) }}
    </p>
  </div>
</template>
