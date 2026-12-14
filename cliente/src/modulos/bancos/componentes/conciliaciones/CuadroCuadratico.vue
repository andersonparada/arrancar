<script setup lang="ts">
import { usarMonedaDeLaCuenta } from '../../composables/comunes/moneda-inyectada';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { rotuloDelSaldoInicialDelBanco } from '../../composables/conciliaciones/textos-de-carga-inicial';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Cuadratica } from '../../servicios/conciliaciones.api';

/** El cuadro cuadrático: saldo inicial, ingresos, egresos y saldo final, de libros y de banco. */
defineProps<{
  libros: Cuadratica;
  banco: Cuadratica;
  saldoInicialDelBanco?: { fecha: string; monto: string } | null;
  /** En una tarjeta los saldos van con el signo de los libros: negativo es saldo por pagar. */
  tarjeta?: boolean;
}>();

const FILAS: { clave: keyof Cuadratica; etiqueta: string }[] = [
  { clave: 'saldoInicial', etiqueta: 'Saldo inicial' },
  { clave: 'ingresos', etiqueta: 'Ingresos' },
  { clave: 'egresos', etiqueta: 'Egresos' },
  { clave: 'saldoFinal', etiqueta: 'Saldo final' },
];

/** La moneda de la cuenta de la pantalla: todos los montos van en ella. */
const moneda = usarMonedaDeLaCuenta();
</script>

<template>
  <TarjetaBase>
    <table class="w-full table-fixed text-xs sm:text-sm">
      <thead>
        <tr class="text-left text-xs text-tierra-500">
          <th class="pb-2 font-medium"></th>
          <th class="pb-2 font-medium">Según libros</th>
          <th class="pb-2 font-medium">Según banco</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-800">
        <tr v-for="fila in FILAS" :key="fila.clave">
          <td class="py-1.5 text-tierra-500">{{ fila.etiqueta }}</td>
          <td class="py-1.5 font-medium" :class="{ 'font-semibold': fila.clave === 'saldoFinal' }">
            {{ formatearMonto(libros[fila.clave], moneda) }}
          </td>
          <td class="py-1.5 font-medium" :class="{ 'font-semibold': fila.clave === 'saldoFinal' }">
            {{ formatearMonto(banco[fila.clave], moneda) }}
          </td>
        </tr>
      </tbody>
    </table>
    <p v-if="tarjeta" class="mt-2 text-xs text-tierra-600 dark:text-tierra-300">
      En una tarjeta de crédito, un saldo negativo es saldo por pagar al emisor.
    </p>
    <p v-if="saldoInicialDelBanco" class="mt-2 text-xs text-tierra-600 dark:text-tierra-300">
      Saldo inicial según banco: {{ rotuloDelSaldoInicialDelBanco(saldoInicialDelBanco.fecha) }},
      {{ formatearMonto(saldoInicialDelBanco.monto, moneda) }}.
    </p>
  </TarjetaBase>
</template>
