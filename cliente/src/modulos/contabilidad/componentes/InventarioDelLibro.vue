<script setup lang="ts">
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Inventario } from '../servicios/estados.api';
import AvisoDeEstado from './AvisoDeEstado.vue';

/** Un inventario del libro: activo, pasivo y patrimonio, cuenta por cuenta con su total. */
defineProps<{ titulo: string; inventario: Inventario }>();
</script>

<template>
  <section class="mb-8 break-inside-avoid-page" :aria-label="titulo">
    <h2 class="mb-2 font-semibold">
      {{ titulo }} <span class="font-normal">al {{ formatearFecha(inventario.fecha) }}</span>
    </h2>
    <AvisoDeEstado
      :texto="
        inventario.cuadra
          ? null
          : 'Este inventario no cuadra: el activo no es igual al pasivo más el patrimonio. Revise las partidas del ejercicio; si sigue igual, avise a su contador.'
      "
    />
    <div
      class="overflow-x-auto rounded-xl ring-1 ring-tierra-200/70 dark:ring-tierra-700 print:overflow-visible print:ring-0"
    >
      <table class="w-full text-sm">
        <caption class="sr-only">
          {{
            titulo
          }}
        </caption>
        <thead class="sr-only">
          <tr>
            <th scope="col">Cuenta</th>
            <th scope="col">Importe</th>
          </tr>
        </thead>
        <tbody v-for="grupo in inventario.grupos" :key="grupo.clave" class="border-t border-tierra-200 first:border-0">
          <tr class="bg-tierra-50 font-semibold dark:bg-tierra-800/60 print:bg-transparent">
            <th scope="rowgroup" class="px-3 py-2 text-left">{{ grupo.nombre }}</th>
            <td class="px-3 py-2 text-right tabular-nums">{{ formatearMonto(grupo.total) }}</td>
          </tr>
          <tr v-for="(linea, indice) in grupo.lineas" :key="linea.cuentaId ?? `${grupo.clave}-${indice}`">
            <th scope="row" class="px-3 py-1.5 pl-6 text-left font-normal">
              <span v-if="linea.codigo" class="mr-2 tabular-nums text-tierra-500 dark:text-tierra-400">{{
                linea.codigo
              }}</span>
              {{ linea.nombre }}
            </th>
            <td class="px-3 py-1.5 text-right tabular-nums">{{ formatearMonto(linea.importe) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
