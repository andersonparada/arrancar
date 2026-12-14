<script setup lang="ts">
import { usarMonedaDeLaCuenta } from '../../composables/comunes/moneda-inyectada';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CorteDeLaConciliacion } from '../../servicios/conciliaciones.api';

/** El estado de cuenta del emisor que se concilia: lo que se registró en el corte. */
defineProps<{ corte: CorteDeLaConciliacion }>();

/** La moneda de la cuenta de la pantalla: todos los montos van en ella. */
const moneda = usarMonedaDeLaCuenta();
</script>

<template>
  <TarjetaBase class="space-y-3">
    <h3 class="text-base font-semibold">Estado de cuenta del emisor</h3>
    <dl class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
      <div>
        <dt class="text-xs text-tierra-500">Fecha de corte</dt>
        <dd>{{ formatearFecha(corte.fechaDeCorte) }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Fecha límite de pago</dt>
        <dd>{{ formatearFecha(corte.fechaLimiteDePago) }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Saldo por pagar según el emisor</dt>
        <dd class="font-semibold">{{ formatearMonto(corte.saldoAlCorte, moneda) }}</dd>
      </div>
      <div v-if="corte.pagoMinimo !== null">
        <dt class="text-xs text-tierra-500">Pago mínimo</dt>
        <dd>{{ formatearMonto(corte.pagoMinimo, moneda) }}</dd>
      </div>
      <div v-if="corte.pagoDeContado !== null">
        <dt class="text-xs text-tierra-500">Pago de contado</dt>
        <dd>{{ formatearMonto(corte.pagoDeContado, moneda) }}</dd>
      </div>
    </dl>
  </TarjetaBase>
</template>
