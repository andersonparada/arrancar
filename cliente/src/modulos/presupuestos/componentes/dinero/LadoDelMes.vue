<script setup lang="ts">
import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Lado, Previsto } from '../../composables/dinero/meses-de-dinero';
import { NOMBRES_DE_IMPUESTO } from '../../composables/dinero/textos-de-dinero';
import type { ImpuestoDelMes } from '../../servicios/dinero.api';

/** Lo que entra o lo que sale en un mes, con lo previsto que se puede marcar y los impuestos que se pueden cambiar. */
defineProps<{ lado: Lado; impuestos: ImpuestoDelMes[] }>();
const emit = defineEmits<{ marcar: [previsto: Previsto]; impuesto: [impuesto: ImpuestoDelMes] }>();
const BOTON =
  'shrink-0 rounded-lg px-3 py-2 font-medium text-campo-700 ring-1 ring-tierra-200 hover:bg-tierra-100 dark:text-campo-300 dark:ring-tierra-700 dark:hover:bg-tierra-700';
</script>

<template>
  <div>
    <h3 class="font-semibold tabular-nums">{{ lado.titulo }} {{ formatearMonto(lado.total) }}</h3>
    <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
      <li v-for="p in lado.previsto" :key="p.clave" class="flex items-center gap-2 py-1.5">
        <span class="min-w-0 flex-1 wrap-break-word">
          {{ p.rubro }}
          <span class="block text-xs text-tierra-600 dark:text-tierra-300">
            {{ p.atrasado ? `atrasado de ${formatearMes(p.mes)}` : 'presupuestado' }}
          </span>
        </span>
        <span class="tabular-nums">{{ formatearMonto(p.monto) }}</span>
        <button
          v-permiso="'presupuestos.dinero.editar'"
          type="button"
          :class="BOTON"
          :aria-label="`Marcar ${p.rubro} de ${formatearMes(p.mes)}`"
          @click="emit('marcar', p)"
        >
          Marcar
        </button>
      </li>
      <li v-for="(linea, i) in lado.lineas" :key="i" class="flex items-center gap-2 py-1.5">
        <span class="min-w-0 flex-1 wrap-break-word">
          {{ linea.concepto ?? linea.origen }}
          <span class="block text-xs text-tierra-600 dark:text-tierra-300">
            {{ linea.concepto ? linea.origen : 'solo el total' }}
          </span>
        </span>
        <span class="tabular-nums">{{ formatearMonto(linea.monto) }}</span>
      </li>
      <li v-for="impuesto in impuestos" :key="impuesto.clase" class="flex items-center gap-2 py-1.5">
        <span class="min-w-0 flex-1 wrap-break-word">
          {{ NOMBRES_DE_IMPUESTO[impuesto.clase] }}
          <span class="block text-xs text-tierra-600 dark:text-tierra-300">
            {{ impuesto.ajustado ? 'cambiado a mano' : 'calculado' }}
          </span>
        </span>
        <span class="tabular-nums">{{ formatearMonto(impuesto.monto) }}</span>
        <button
          v-permiso="'presupuestos.dinero.editar'"
          type="button"
          :class="BOTON"
          :aria-label="`Cambiar ${NOMBRES_DE_IMPUESTO[impuesto.clase]}`"
          @click="emit('impuesto', impuesto)"
        >
          Cambiar
        </button>
      </li>
    </ul>
    <p
      v-if="!lado.previsto.length && !lado.lineas.length && !impuestos.length"
      class="text-tierra-600 dark:text-tierra-300"
    >
      Nada.
    </p>
  </div>
</template>
