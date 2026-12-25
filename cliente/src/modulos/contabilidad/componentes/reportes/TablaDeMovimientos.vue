<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { textoDelNumeroDeDiario } from '../../composables/reportes/filtros-de-reporte';
import type { MovimientoDeLibro } from '../../servicios/reportes.api';
import MontoConLado from './MontoConLado.vue';

/**
 * Los movimientos de una cuenta (Mayor) o de un tercero (auxiliar): saldo anterior, cada movimiento con su saldo
 * corrido y el saldo final. La tabla se desplaza dentro de su caja en el celular; la página no.
 */
defineProps<{
  titulo: string;
  saldoAnterior: string;
  movimientos: MovimientoDeLibro[];
  debe: string;
  haber: string;
  saldoFinal: string;
  /** Cómo se llama el último renglón; «Saldo asignado» cuando hay movimientos sin tercero. */
  tituloDeTotales?: string;
}>();
const puedeAbrir = usarSesion().puede('contabilidad.partidas.ver');
</script>

<template>
  <section class="print:break-inside-avoid-page" :aria-label="titulo">
    <h3 class="mb-1.5 font-semibold">{{ titulo }}</h3>
    <div
      class="relative overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700 print:overflow-visible print:ring-0"
    >
      <table class="min-w-full text-sm print:text-xs">
        <caption class="sr-only">
          {{
            titulo
          }}
        </caption>
        <thead class="bg-tierra-50 text-left text-xs text-tierra-600 dark:bg-tierra-800 dark:text-tierra-300">
          <tr>
            <th scope="col" class="px-3 py-2 font-medium">Fecha</th>
            <th scope="col" class="px-3 py-2 font-medium">Partida</th>
            <th scope="col" class="px-3 py-2 font-medium">Detalle</th>
            <th scope="col" class="px-3 py-2 text-right font-medium">Debe</th>
            <th scope="col" class="px-3 py-2 text-right font-medium">Haber</th>
            <th scope="col" class="px-3 py-2 text-right font-medium">Saldo</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
          <tr class="font-medium">
            <td colspan="5" class="px-3 py-2">Saldo anterior</td>
            <td class="px-3 py-2 text-right"><MontoConLado :saldo="saldoAnterior" /></td>
          </tr>
          <tr v-for="(m, i) in movimientos" :key="i">
            <td class="whitespace-nowrap px-3 py-2 align-top">{{ formatearFecha(m.fecha) }}</td>
            <td class="whitespace-nowrap px-3 py-2 align-top">
              <RouterLink
                v-if="puedeAbrir"
                :to="{ name: 'contabilidad.partidas.ficha', params: { partidaId: m.partidaId } }"
                class="underline-offset-2 hover:underline"
                >{{ m.numero }}</RouterLink
              >
              <template v-else>{{ m.numero }}</template>
              <span class="block text-xs text-tierra-600 dark:text-tierra-300">{{
                textoDelNumeroDeDiario(m.numeroDeDiario)
              }}</span>
            </td>
            <td class="min-w-48 px-3 py-2 align-top">
              {{ m.descripcion ?? m.glosa }}
              <span v-if="m.descripcion" class="block text-xs text-tierra-600 dark:text-tierra-300">{{ m.glosa }}</span>
            </td>
            <td class="px-3 py-2 text-right align-top tabular-nums">
              {{ Number(m.debe) ? formatearMonto(m.debe) : '' }}
            </td>
            <td class="px-3 py-2 text-right align-top tabular-nums">
              {{ Number(m.haber) ? formatearMonto(m.haber) : '' }}
            </td>
            <td class="px-3 py-2 text-right align-top"><MontoConLado :saldo="m.saldo" /></td>
          </tr>
        </tbody>
        <tfoot class="bg-tierra-50 font-semibold dark:bg-tierra-800">
          <tr>
            <th scope="row" colspan="3" class="px-3 py-2 text-left">
              {{ tituloDeTotales ?? 'Totales y saldo final' }}
            </th>
            <td class="px-3 py-2 text-right tabular-nums">{{ formatearMonto(debe) }}</td>
            <td class="px-3 py-2 text-right tabular-nums">{{ formatearMonto(haber) }}</td>
            <td class="px-3 py-2 text-right"><MontoConLado :saldo="saldoFinal" /></td>
          </tr>
        </tfoot>
      </table>
    </div>
  </section>
</template>
