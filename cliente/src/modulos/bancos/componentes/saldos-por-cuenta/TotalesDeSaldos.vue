<script setup lang="ts">
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { gruposDeTotales } from '../../composables/saldos-por-cuenta/totales-por-moneda';
import type { TotalesDeUnaMoneda } from '../../servicios/saldos-por-cuenta.api';

/**
 * Los lados, sin compensar y por moneda (nunca se suman monedas distintas): Bancos (saldo a favor), Sobregiros
 * bancarios (saldo en contra, en valor absoluto) y, solo si hay, Tarjetas de crédito (lo que se debe y lo que queda del
 * límite) y las que tienen saldo a favor. Con una sola moneda no lleva encabezado.
 */
const props = defineProps<{ porMoneda: TotalesDeUnaMoneda[]; nota: string }>();

const monedas = computed(() => gruposDeTotales(props.porMoneda));
</script>

<template>
  <section aria-label="Totales sin compensar" class="space-y-3 break-inside-avoid">
    <div v-for="moneda in monedas" :key="moneda.moneda" class="space-y-2">
      <h3 v-if="monedas.length > 1" class="text-sm font-semibold text-tierra-700 dark:text-tierra-200">
        Cuentas en {{ moneda.moneda }}
      </h3>
      <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <TarjetaBase v-for="grupo in moneda.grupos" :key="grupo.titulo">
          <h3 class="font-semibold">Total {{ grupo.titulo }}</h3>
          <p class="text-xs text-tierra-500">{{ grupo.total.cantidadDeCuentas }} cuenta(s)</p>
          <dl class="mt-2 space-y-1 text-sm">
            <div class="flex justify-between gap-3">
              <dt>{{ grupo.tarjetas ? (grupo.porPagar ? 'Saldo por pagar' : 'Saldo a favor') : 'Saldo en libros' }}</dt>
              <dd class="tabular-nums">{{ formatearMonto(grupo.total.saldoEnLibros, moneda.moneda) }}</dd>
            </div>
            <div v-if="!grupo.tarjetas" class="flex justify-between gap-3">
              <dt>Cheques posfechados</dt>
              <dd class="tabular-nums">{{ formatearMonto(grupo.total.chequesPosfechados, moneda.moneda) }}</dd>
            </div>
            <div class="flex justify-between gap-3 font-semibold">
              <dt>{{ grupo.tarjetas ? 'Disponible de crédito' : 'Disponible' }}</dt>
              <dd class="tabular-nums">{{ formatearMonto(grupo.total.disponible, moneda.moneda) }}</dd>
            </div>
          </dl>
        </TarjetaBase>
      </div>
    </div>
    <p v-if="nota" class="text-xs text-tierra-600 dark:text-tierra-300">{{ nota }}</p>
  </section>
</template>
