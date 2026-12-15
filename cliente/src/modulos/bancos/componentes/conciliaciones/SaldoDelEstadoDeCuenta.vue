<script setup lang="ts">
import { usarMonedaDeLaCuenta } from '../../composables/comunes/moneda-inyectada';
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { saldoSegunElEmisor } from '../../composables/conciliaciones/saldo-de-tarjeta';

/**
 * El saldo calculado, destacado, con el texto que explica qué hacer si no coincide con el papel. En una tarjeta de
 * crédito se muestra como «saldo por pagar», con el signo con que lo dice el emisor.
 */
const props = defineProps<{ saldo: string; tarjeta?: boolean }>();
const mostrado = computed(() => saldoSegunElEmisor(props.saldo, !!props.tarjeta) ?? props.saldo);

/** La moneda de la cuenta de la pantalla: todos los montos van en ella. */
const moneda = usarMonedaDeLaCuenta();
</script>

<template>
  <TarjetaBase class="space-y-2 bg-campo-50 dark:bg-campo-950/40">
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      {{
        tarjeta
          ? 'Saldo por pagar que debe mostrar el estado de cuenta del emisor'
          : 'Saldo que debe mostrar su estado de cuenta'
      }}
    </p>
    <p class="text-3xl font-bold text-campo-800 dark:text-campo-300">{{ formatearMonto(mostrado, moneda) }}</p>
    <p v-if="tarjeta" class="text-sm text-tierra-600 dark:text-tierra-300">
      Compárelo con el saldo del corte. Si no coincide, marque las cuotas que el emisor ya facturó o registre el
      interés, la comisión o el cargo que falte como nota de débito con fecha hasta el corte.
    </p>
    <p v-else class="text-sm text-tierra-600 dark:text-tierra-300">
      Compárelo con su estado de cuenta. Si no coincide, registre la comisión, interés o cargo que falte como nota con
      fecha de este mes.
    </p>
  </TarjetaBase>
</template>
