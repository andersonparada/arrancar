<script setup lang="ts">
import TablaDesplazable from '@/modulos/core/componentes/TablaDesplazable.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { LineaDePartida } from '../servicios/partidas.api';

/** Las líneas de la partida ya hecha: cuenta, detalle y montos. En celulares angostos la tabla se desliza y lo dice. */
defineProps<{ lineas: LineaDePartida[]; totalDebe: string; totalHaber: string }>();
const monto = (valor: string): string => (Number(valor) ? formatearMonto(valor) : '');
const deQuien = ({ terceroNombre, referenciaReservada }: LineaDePartida): string | null =>
  terceroNombre ?? (referenciaReservada ? `Reservado ${referenciaReservada}` : null);
</script>

<template>
  <TablaDesplazable etiqueta="Líneas de la partida">
    <table class="w-full text-sm">
      <caption class="sr-only">
        Líneas de la partida
      </caption>
      <thead class="bg-tierra-100 text-left text-xs dark:bg-tierra-800">
        <tr>
          <th scope="col" class="px-3 py-2">Cuenta</th>
          <th scope="col" class="px-3 py-2">Detalle</th>
          <th scope="col" class="px-3 py-2 text-right">Debe</th>
          <th scope="col" class="px-3 py-2 text-right">Haber</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="linea in lineas" :key="linea.numero" class="border-t border-tierra-100 dark:border-tierra-700">
          <td class="px-3 py-2">{{ linea.cuentaCodigo }} · {{ linea.cuentaNombre }}</td>
          <td class="px-3 py-2 text-tierra-600 dark:text-tierra-300">
            <span v-if="deQuien(linea)" class="block font-medium text-tierra-800 dark:text-tierra-100">
              {{ deQuien(linea) }}
            </span>
            {{ linea.descripcion }}
          </td>
          <td class="px-3 py-2 text-right tabular-nums">{{ monto(linea.debe) }}</td>
          <td class="px-3 py-2 text-right tabular-nums">{{ monto(linea.haber) }}</td>
        </tr>
      </tbody>
      <tfoot class="border-t border-tierra-300 font-semibold dark:border-tierra-600">
        <tr>
          <td class="px-3 py-2" colspan="2">Totales</td>
          <td class="px-3 py-2 text-right tabular-nums">{{ formatearMonto(totalDebe) }}</td>
          <td class="px-3 py-2 text-right tabular-nums">{{ formatearMonto(totalHaber) }}</td>
        </tr>
      </tfoot>
    </table>
  </TablaDesplazable>
</template>
