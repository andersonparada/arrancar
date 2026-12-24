<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Movimiento } from '../servicios/tipos-de-caja';
import { ETIQUETA_DEL_MOVIMIENTO } from '../textos';
import { avisoDelDeposito, puedeAceptar, puedeRechazar } from './acciones-en-transito';

/**
 * El dinero que salió de una caja y todavía no llegó: depósitos esperando la boleta y traslados esperando a la otra
 * caja. Un traslado lo acepta también el responsable de la caja que lo recibe; el servidor revisa quién puede en cada caso.
 */
const props = defineProps<{ movimientos: readonly Movimiento[]; puedeConfirmar: boolean; bancosActivo: boolean }>();
const emit = defineEmits<{ aceptar: [movimiento: Movimiento]; rechazar: [movimiento: Movimiento] }>();

const contexto = computed(() => ({ puedeConfirmar: props.puedeConfirmar, bancosActivo: props.bancosActivo }));
</script>

<template>
  <section v-if="movimientos.length" aria-labelledby="titulo-en-transito" class="space-y-3">
    <h2 id="titulo-en-transito" class="text-lg font-semibold">Dinero en tránsito</h2>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Mientras no se confirme, este dinero no está en ninguna caja. Confirme o rechace cada uno cuando llegue; con
      Bancos activo, el depósito se confirma con su nota de Bancos.
    </p>
    <div class="grid gap-3 lg:grid-cols-2">
      <TarjetaBase v-for="movimiento in movimientos" :key="movimiento.id" class="space-y-2">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 class="font-semibold">{{ ETIQUETA_DEL_MOVIMIENTO[movimiento.tipo] }} #{{ movimiento.numero }}</h3>
            <p class="text-sm text-tierra-600 dark:text-tierra-300">
              {{ formatearFechaHora(movimiento.creadoEn)
              }}<template v-if="movimiento.creadoPorNombre"> · {{ movimiento.creadoPorNombre }}</template>
            </p>
          </div>
          <div class="flex items-center gap-2">
            <InsigniaBase tono="trigo">En tránsito</InsigniaBase>
            <span class="font-semibold tabular-nums">{{ formatearMonto(movimiento.monto) }}</span>
          </div>
        </div>
        <p v-if="avisoDelDeposito(movimiento, contexto)" class="text-sm text-tierra-600 dark:text-tierra-300">
          {{ avisoDelDeposito(movimiento, contexto) }}
        </p>
        <div
          v-if="puedeAceptar(movimiento, contexto) || puedeRechazar(movimiento, contexto)"
          class="flex flex-wrap gap-2"
        >
          <BotonBase v-if="puedeAceptar(movimiento, contexto)" pequeno @click="emit('aceptar', movimiento)">
            {{ movimiento.tipo === 'traslado' ? 'Aceptar traslado' : 'Confirmar depósito' }}
          </BotonBase>
          <BotonBase
            v-if="puedeRechazar(movimiento, contexto)"
            variante="secundario"
            pequeno
            @click="emit('rechazar', movimiento)"
            >Rechazar</BotonBase
          >
        </div>
      </TarjetaBase>
    </div>
  </section>
</template>
