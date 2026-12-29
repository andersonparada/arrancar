<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { InteresesDelCliente } from '../../servicios/tipos-de-intereses';

/**
 * El interés por mora corrido y sin documentar de un cliente (o de uno de sus documentos): siempre «estimado», porque
 * no es un cargo hasta que alguien lo cobra con su documento.
 */
const props = defineProps<{ intereses: InteresesDelCliente | null; clienteId: string | null; cargoId?: string }>();
const cargos = computed(() =>
  (props.intereses?.cargos ?? []).filter(
    (cargo) => cargo.pendiente !== '0.00' && (!props.cargoId || cargo.cargoId === props.cargoId),
  ),
);
</script>

<template>
  <section
    v-if="clienteId && intereses && cargos.length > 0"
    class="space-y-2 rounded-2xl bg-trigo-50 p-4 text-sm dark:bg-tierra-800"
    aria-label="Intereses por mora (estimado)"
  >
    <h2 class="font-semibold">Intereses por mora (estimado) al {{ formatearFecha(intereses.hasta) }}</h2>
    <ul class="space-y-1">
      <li v-for="cargo in cargos" :key="cargo.cargoId" class="flex flex-wrap justify-between gap-x-4">
        <span>
          {{ cargo.documento }}: {{ cargo.dias }} días al {{ cargo.tasaAnual }} % anual sobre
          {{ formatearMonto(cargo.capitalPendiente) }}
        </span>
        <span class="font-semibold">{{ formatearMonto(cargo.pendiente) }}</span>
      </li>
    </ul>
    <RouterLink
      :to="{ name: 'cuentas-por-cobrar.intereses.cliente', params: { clienteId } }"
      class="font-semibold text-campo-700 underline dark:text-campo-300"
    >
      Ver y cobrar los intereses
    </RouterLink>
  </section>
</template>
