<script setup lang="ts">
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  AYUDA_DE_CLASIFICACION,
  TEXTO_DE_CLASIFICACION,
  TEXTO_DE_RETENCION,
} from '../../composables/isr-mensual/datos-del-isr';
import { esNegativo, nombreDelTipoDte, numeroDeDocumento } from '../../composables/libro/datos-del-libro';
import type { FilaDelIsr } from '../../servicios/isr-mensual.api';

/** Cada factura y nota del mes con su base sin IVA, cómo se clasificó y el estado de su retención. */
defineProps<{ filas: FilaDelIsr[] }>();
</script>

<template>
  <div
    class="max-w-full overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 focus-visible:outline-2 dark:bg-tierra-800/60 dark:ring-tierra-700"
    role="region"
    aria-label="Facturas del mes para el ISR"
    tabindex="0"
  >
    <table class="w-full min-w-max border-collapse text-sm">
      <caption class="sr-only">
        Facturas y notas del mes con su base sin IVA y su clasificación para el ISR. Las filas en rojo restan.
      </caption>
      <thead class="bg-tierra-100 text-left text-xs uppercase text-tierra-700 dark:bg-tierra-800 dark:text-tierra-200">
        <tr>
          <th scope="col" class="px-3 py-2 font-semibold">Fecha</th>
          <th scope="col" class="px-3 py-2 font-semibold">Tipo</th>
          <th scope="col" class="px-3 py-2 font-semibold">Documento</th>
          <th scope="col" class="px-3 py-2 font-semibold">Cliente</th>
          <th scope="col" class="px-3 py-2 text-right font-semibold">Base sin IVA</th>
          <th scope="col" class="px-3 py-2 font-semibold">Clasificación</th>
          <th scope="col" class="px-3 py-2 font-semibold">Retención</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
        <tr
          v-for="fila in filas"
          :key="fila.documentoId"
          :class="esNegativo(fila.base) ? 'text-red-700 dark:text-red-400' : ''"
        >
          <td class="whitespace-nowrap px-3 py-2">{{ formatearFecha(fila.fecha) }}</td>
          <td class="px-3 py-2">
            <abbr :title="nombreDelTipoDte(fila.tipoDte)" class="no-underline">{{ fila.tipoDte ?? '—' }}</abbr>
          </td>
          <td class="whitespace-nowrap px-3 py-2">
            <RouterLink
              :to="{ name: 'libro-de-ventas.documentos.ficha', params: { documentoId: fila.documentoId } }"
              class="font-medium underline underline-offset-2 hover:text-campo-700 dark:hover:text-campo-300"
              :aria-label="`Ver el documento ${numeroDeDocumento(fila)}`"
            >
              {{ numeroDeDocumento(fila) }}
            </RouterLink>
          </td>
          <td class="min-w-48 px-3 py-2">{{ fila.nombre }}</td>
          <td class="px-3 py-2 text-right tabular-nums">{{ formatearMonto(fila.base) }}</td>
          <td class="px-3 py-2">
            <InsigniaBase
              :tono="fila.clasificacion === 'pago_directo' ? 'trigo' : 'campo'"
              :title="AYUDA_DE_CLASIFICACION[fila.clasificacion]"
            >
              {{ TEXTO_DE_CLASIFICACION[fila.clasificacion] }}
            </InsigniaBase>
          </td>
          <td class="whitespace-nowrap px-3 py-2">{{ fila.retencion ? TEXTO_DE_RETENCION[fila.retencion] : '—' }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
