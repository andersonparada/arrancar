<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { textoDelNumeroDeDiario } from '../../composables/reportes/filtros-de-reporte';
import type { PartidaDelDiario } from '../../servicios/reportes.api';
import { TIPOS_DE_PARTIDA } from '../../textos';

/**
 * Una partida del Diario con sus líneas. La anulada se ve marcada y no suma en los totales. El número de Diario es el
 * correlativo en orden de fecha que se da al cerrar el mes: mientras tanto se avisa que el mes sigue abierto.
 */
defineProps<{ partida: PartidaDelDiario }>();
const puedeAbrir = usarSesion().puede('contabilidad.partidas.ver');
</script>

<template>
  <article
    class="rounded-2xl bg-white p-4 ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700 print:break-inside-avoid print:p-2 print:ring-0"
    :class="{ 'opacity-70': partida.anulada }"
  >
    <header class="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
      <div class="min-w-0">
        <h3 class="font-semibold">
          <RouterLink
            v-if="puedeAbrir"
            :to="{ name: 'contabilidad.partidas.ficha', params: { partidaId: partida.id } }"
            class="underline-offset-2 hover:underline"
          >
            Partida {{ partida.numero }}
          </RouterLink>
          <template v-else>Partida {{ partida.numero }}</template>
          <span class="ml-2 text-sm font-normal text-tierra-600 dark:text-tierra-300">
            {{ textoDelNumeroDeDiario(partida.numeroDeDiario) }}
          </span>
        </h3>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          {{ formatearFecha(partida.fecha) }} · {{ TIPOS_DE_PARTIDA[partida.tipo] }}
        </p>
      </div>
      <div class="flex items-center gap-2">
        <InsigniaBase v-if="partida.anulada" tono="rojo">Anulada</InsigniaBase>
        <span class="tabular-nums font-medium">{{ formatearMonto(partida.total) }}</span>
      </div>
    </header>
    <p class="mt-1 text-sm">{{ partida.glosa }}</p>

    <div class="mt-3 overflow-x-auto">
      <table class="min-w-full text-sm print:text-xs">
        <caption class="sr-only">
          Líneas de la partida
          {{
            partida.numero
          }}
        </caption>
        <thead class="text-left text-xs text-tierra-600 dark:text-tierra-300">
          <tr>
            <th scope="col" class="py-1 pr-3 font-medium">Cuenta</th>
            <th scope="col" class="px-3 py-1 text-right font-medium">Debe</th>
            <th scope="col" class="py-1 pl-3 text-right font-medium">Haber</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
          <tr v-for="linea in partida.lineas" :key="linea.numero">
            <td class="py-1.5 pr-3">
              <span class="font-medium">{{ linea.cuentaCodigo }}</span> · {{ linea.cuentaNombre }}
              <span v-if="linea.descripcion" class="block text-xs text-tierra-600 dark:text-tierra-300">{{
                linea.descripcion
              }}</span>
            </td>
            <td class="px-3 py-1.5 text-right tabular-nums">
              {{ Number(linea.debe) ? formatearMonto(linea.debe) : '' }}
            </td>
            <td class="py-1.5 pl-3 text-right tabular-nums">
              {{ Number(linea.haber) ? formatearMonto(linea.haber) : '' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </article>
</template>
