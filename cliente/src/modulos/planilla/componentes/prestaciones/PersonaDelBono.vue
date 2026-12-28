<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { ChevronDown, TriangleAlert } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { textoDeAvisoDeRecibo } from '../../composables/planillas/avisos-de-recibo';
import { categoriaDe } from '../../composables/prestaciones/resumen-de-bono';
import type { PersonaDelBono, RenglonDeLaCuenta } from '../../servicios/prestaciones.api';

/** Lo que le toca a una persona y, al abrirlo, por qué. Los avisos están siempre a la vista. */
const props = defineProps<{ persona: PersonaDelBono; verFicha: boolean }>();

const abierta = ref(false);
const idDeLaCuenta = useId();
const categoria = computed(() => categoriaDe(props.persona));
const INSIGNIAS = {
  por_corregir: { tono: 'trigo', texto: 'Por corregir' },
  listas: { tono: 'campo', texto: 'Lista' },
  no_entran: { tono: 'tierra', texto: 'No entra' },
} as const;
const porQueNoEntra = computed(() =>
  props.persona.estado === 'ya_pagada'
    ? 'Ya se le pagó este período.'
    : 'No hay recibos ni saldo inicial para calcularle este período.',
);

function valorDe({ monto, rango, texto }: RenglonDeLaCuenta): string {
  if (monto !== null) return formatearMonto(monto);
  return rango ? `${formatearFecha(rango.desde)} al ${formatearFecha(rango.hasta)}` : (texto ?? '');
}
</script>

<template>
  <article class="rounded-2xl bg-white ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700">
    <button
      type="button"
      class="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl p-4 text-left"
      :aria-expanded="abierta"
      :aria-controls="idDeLaCuenta"
      @click="abierta = !abierta"
    >
      <span class="min-w-0 flex-[1_1_10rem]">
        <span class="block font-medium">{{ persona.nombre }}</span>
        <InsigniaBase :tono="INSIGNIAS[categoria].tono">{{ INSIGNIAS[categoria].texto }}</InsigniaBase>
      </span>
      <span v-if="persona.aPagar !== null" class="ml-auto text-right">
        <span class="block text-xs text-tierra-500 dark:text-tierra-300">A pagar</span>
        <span class="block font-semibold tabular-nums">{{ formatearMonto(persona.aPagar) }}</span>
      </span>
      <ChevronDown class="size-5 shrink-0 transition-transform" :class="{ 'rotate-180': abierta }" aria-hidden="true" />
      <span class="sr-only">Ver cómo se calculó</span>
    </button>
    <div class="space-y-2 px-4 pb-3 text-sm empty:hidden">
      <p v-if="categoria === 'no_entran'" class="text-tierra-600 dark:text-tierra-300">{{ porQueNoEntra }}</p>
      <p v-for="aviso in persona.avisos" :key="aviso.codigo" class="flex gap-2">
        <TriangleAlert class="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
        <span>{{ textoDeAvisoDeRecibo(aviso.codigo, aviso) }}</span>
      </p>
    </div>
    <div v-show="abierta" :id="idDeLaCuenta" class="border-t border-tierra-100 p-4 text-sm dark:border-tierra-700">
      <dl v-if="persona.cuenta.length" class="space-y-1">
        <div v-for="renglon in persona.cuenta" :key="renglon.rotulo" class="flex justify-between gap-3">
          <dt class="text-tierra-600 dark:text-tierra-300">{{ renglon.rotulo }}</dt>
          <dd class="text-right tabular-nums">{{ valorDe(renglon) }}</dd>
        </div>
        <div v-if="persona.provisionado !== null" class="flex justify-between gap-3 pt-2">
          <dt class="text-tierra-600 dark:text-tierra-300">Ya apartado en la provisión</dt>
          <dd class="tabular-nums">{{ formatearMonto(persona.provisionado) }}</dd>
        </div>
      </dl>
      <p v-else>No hay con qué calcular. Revise sus saldos iniciales.</p>
      <RouterLink
        v-if="verFicha"
        class="mt-3 inline-block font-medium text-campo-700 underline dark:text-campo-300"
        :to="{ name: 'planilla.trabajadores.ficha', params: { trabajadorId: persona.trabajadorId } }"
      >
        Abrir la ficha de {{ persona.nombre }}
      </RouterLink>
    </div>
  </article>
</template>
