<script setup lang="ts">
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { cifraConLado } from '../composables/aperturas-del-inicio';
import type { CuentaDelDesglose } from '../servicios/inicio.api';

/**
 * Las cuentas de un módulo que separa su carga inicial de lo registrado después: tabla en pantallas anchas y un bloque
 * por cuenta en el teléfono. Solo muestra lo que calculó el servidor.
 */
defineProps<{ modulo: string; cuentas: CuentaDelDesglose[]; fechaDeCorte: string }>();

const COLUMNAS = [
  { campo: 'cargaInicial', titulo: 'Carga inicial' },
  { campo: 'movimientosPosteriores', titulo: 'Movimientos posteriores' },
  { campo: 'total', titulo: 'Total a la apertura' },
] as const;
const cifra = (monto: string): string => cifraConLado(monto, formatearMonto);
</script>

<template>
  <p class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
    La apertura lleva el total: lo que cargó como saldo inicial más lo que registró después, hasta el
    {{ formatearFecha(fechaDeCorte) }}.
  </p>
  <table class="mt-2 hidden w-full text-sm sm:table">
    <caption class="sr-only">
      Carga inicial y movimientos posteriores de
      {{
        modulo
      }}
    </caption>
    <thead class="text-xs text-tierra-600 dark:text-tierra-300">
      <tr class="border-b border-tierra-200 dark:border-tierra-700">
        <th scope="col" class="py-1.5 pr-3 text-left font-medium">Cuenta</th>
        <th v-for="c in COLUMNAS" :key="c.campo" scope="col" class="py-1.5 pl-3 text-right font-medium">
          {{ c.titulo }}
        </th>
      </tr>
    </thead>
    <tbody class="divide-y divide-tierra-200 dark:divide-tierra-700">
      <tr v-for="(cuenta, i) in cuentas" :key="`${cuenta.rol}-${cuenta.llave}-${i}`">
        <th scope="row" class="py-1.5 pr-3 text-left font-normal">{{ cuenta.etiqueta }}</th>
        <td
          v-for="c in COLUMNAS"
          :key="c.campo"
          class="py-1.5 pl-3 text-right tabular-nums"
          :class="{ 'font-semibold': c.campo === 'total' }"
        >
          {{ cifra(cuenta[c.campo]) }}
        </td>
      </tr>
    </tbody>
  </table>
  <ul class="mt-2 divide-y divide-tierra-200 text-sm dark:divide-tierra-700 sm:hidden">
    <li v-for="(cuenta, i) in cuentas" :key="`${cuenta.rol}-${cuenta.llave}-${i}`" class="py-2">
      <p class="break-words font-medium">{{ cuenta.etiqueta }}</p>
      <dl class="mt-1">
        <div
          v-for="c in COLUMNAS"
          :key="c.campo"
          class="flex flex-wrap justify-between gap-x-3"
          :class="{ 'font-semibold': c.campo === 'total' }"
        >
          <dt class="text-tierra-600 dark:text-tierra-300">{{ c.titulo }}</dt>
          <dd class="tabular-nums">{{ cifra(cuenta[c.campo]) }}</dd>
        </div>
      </dl>
    </li>
  </ul>
</template>
