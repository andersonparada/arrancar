<script setup lang="ts">
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { BalanceDeComprobacion, SaldoEnColumnas } from '../../servicios/reportes.api';

/**
 * El Balance de comprobación en columnas deudor/acreedor. Las cuentas de arriba (en negrita) suman a sus hijas; los
 * totales salen solo de las de detalle. La tabla se desplaza dentro de su caja; la página no.
 */
defineProps<{ balance: BalanceDeComprobacion }>();

/** Cero se deja en blanco para que se vea qué cuentas tienen saldo. */
const cifra = (valor: string): string => (Number(valor) ? formatearMonto(valor) : '');
const columnas = (saldo: SaldoEnColumnas): string[] => [cifra(saldo.deudor), cifra(saldo.acreedor)];
const CELDA = 'px-3 py-1.5 text-right tabular-nums';
</script>

<template>
  <div
    class="overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700 print:overflow-visible print:ring-0"
  >
    <table class="min-w-full text-sm print:text-xs">
      <caption class="sr-only">
        Balance de comprobación
      </caption>
      <thead class="bg-tierra-50 text-xs text-tierra-600 dark:bg-tierra-800 dark:text-tierra-300">
        <tr>
          <th scope="col" rowspan="2" class="px-3 py-2 text-left font-medium">Cuenta</th>
          <th scope="colgroup" colspan="2" class="px-3 pt-2 text-center font-medium">Saldo inicial</th>
          <th scope="col" rowspan="2" class="px-3 py-2 text-right font-medium">Debe</th>
          <th scope="col" rowspan="2" class="px-3 py-2 text-right font-medium">Haber</th>
          <th scope="colgroup" colspan="2" class="px-3 pt-2 text-center font-medium">Saldo final</th>
        </tr>
        <tr>
          <th scope="col" class="px-3 pb-2 text-right font-medium">Deudor</th>
          <th scope="col" class="px-3 pb-2 text-right font-medium">Acreedor</th>
          <th scope="col" class="px-3 pb-2 text-right font-medium">Deudor</th>
          <th scope="col" class="px-3 pb-2 text-right font-medium">Acreedor</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
        <tr v-for="fila in balance.filas" :key="fila.cuentaId" :class="{ 'font-semibold': !fila.esDeDetalle }">
          <th
            scope="row"
            class="min-w-56 px-3 py-1.5 text-left font-[inherit]"
            :style="{ paddingLeft: `${0.75 + (fila.nivel - 1) * 0.75}rem` }"
          >
            <span class="tabular-nums">{{ fila.codigo }}</span> · {{ fila.nombre }}
          </th>
          <td v-for="(valor, i) in columnas(fila.saldoInicial)" :key="`i${i}`" :class="CELDA">{{ valor }}</td>
          <td :class="CELDA">{{ cifra(fila.debe) }}</td>
          <td :class="CELDA">{{ cifra(fila.haber) }}</td>
          <td v-for="(valor, i) in columnas(fila.saldoFinal)" :key="`f${i}`" :class="CELDA">{{ valor }}</td>
        </tr>
      </tbody>
      <tfoot class="bg-tierra-50 font-semibold dark:bg-tierra-800">
        <tr>
          <th scope="row" class="px-3 py-2 text-left">Totales (cuentas de detalle)</th>
          <td v-for="(valor, i) in columnas(balance.totales.saldoInicial)" :key="`ti${i}`" :class="CELDA">
            {{ valor }}
          </td>
          <td :class="CELDA">{{ formatearMonto(balance.totales.debe) }}</td>
          <td :class="CELDA">{{ formatearMonto(balance.totales.haber) }}</td>
          <td v-for="(valor, i) in columnas(balance.totales.saldoFinal)" :key="`tf${i}`" :class="CELDA">{{ valor }}</td>
        </tr>
      </tfoot>
    </table>
  </div>
</template>
