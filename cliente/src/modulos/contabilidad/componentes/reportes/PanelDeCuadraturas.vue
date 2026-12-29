<script setup lang="ts">
import { CircleCheck, TriangleAlert } from 'lucide-vue-next';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { resumenDeLoConciliado } from '../../composables/reportes/conciliatorias-de-cuadraturas';
import { rotular } from '../../composables/reportes/filtros-de-reporte';
import { saldoConPalabra } from '../../composables/reportes/saldo-con-palabra';
import DocumentosConciliatorios from './DocumentosConciliatorios.vue';
import type { Cuadraturas } from '../../servicios/reportes.api';

/**
 * Lo que dicen los auxiliares de cada módulo contra el Mayor, calculado al momento (no es el resultado del último
 * cierre). Cada sección dice qué hacer con lo que no cuadra.
 */
defineProps<{ cuadraturas: Cuadraturas }>();
const lista = (claves: string[]): string => claves.map(rotular).join(', ');
const CELDA = 'px-3 py-2 text-right tabular-nums';
const CAJA =
  'overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700 print:overflow-visible print:ring-0';
</script>

<template>
  <div class="space-y-4">
    <p
      class="flex items-start gap-2 rounded-xl px-3 py-2 text-sm ring-1"
      :class="
        cuadraturas.cuadra
          ? 'bg-campo-50 text-campo-900 ring-campo-200 dark:bg-campo-950/40 dark:text-campo-100 dark:ring-campo-800'
          : 'bg-red-50 text-red-900 ring-red-200 dark:bg-red-950/40 dark:text-red-100 dark:ring-red-800'
      "
      role="status"
    >
      <component
        :is="cuadraturas.cuadra ? CircleCheck : TriangleAlert"
        class="mt-0.5 size-4 shrink-0"
        aria-hidden="true"
      />
      <span v-if="cuadraturas.cuadra">
        Todo cuadra al {{ formatearFecha(cuadraturas.corte) }}. {{ resumenDeLoConciliado(cuadraturas) }}
      </span>
      <span v-else>
        Hay diferencias sin explicar al {{ formatearFecha(cuadraturas.corte) }}. Revise cada sección: una diferencia
        suele venir de un hecho que no llegó a contabilidad o de una cuenta sin enlazar.
        {{ resumenDeLoConciliado(cuadraturas) }}
      </span>
    </p>

    <section v-if="cuadraturas.comparadas.length" aria-labelledby="titulo-diferencias">
      <h2 id="titulo-diferencias" class="mb-1.5 font-semibold">Auxiliares contra el Mayor</h2>
      <div :class="CAJA">
        <table class="min-w-full text-sm print:text-xs">
          <thead class="bg-tierra-50 text-left text-xs text-tierra-600 dark:bg-tierra-800 dark:text-tierra-300">
            <tr>
              <th scope="col" class="px-3 py-2 font-medium">Cuenta</th>
              <th scope="col" class="px-3 py-2 font-medium">De dónde viene</th>
              <th scope="col" class="px-3 py-2 text-right font-medium">Auxiliares</th>
              <th scope="col" class="px-3 py-2 text-right font-medium">Mayor</th>
              <th scope="col" class="px-3 py-2 text-right font-medium">Asentado en otra fecha</th>
              <th scope="col" class="px-3 py-2 text-right font-medium">Sin explicar</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
            <tr v-for="d in cuadraturas.comparadas" :key="d.cuentaId">
              <td class="min-w-48 px-3 py-2">{{ d.cuenta }}</td>
              <td class="min-w-40 px-3 py-2">{{ lista(d.modulos) }} · {{ lista(d.roles) }}</td>
              <td :class="CELDA">{{ saldoConPalabra(d.auxiliares) }}</td>
              <td :class="CELDA">{{ saldoConPalabra(d.mayor) }}</td>
              <td :class="CELDA">{{ formatearMonto(d.conciliatorias) }}</td>
              <td :class="[CELDA, Number(d.sinExplicar) ? 'font-semibold text-red-700 dark:text-red-300' : '']">
                {{ formatearMonto(d.sinExplicar) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <DocumentosConciliatorios v-if="cuadraturas.conciliado.documentos" :cuadraturas="cuadraturas" />

    <section v-if="cuadraturas.sinEnlace.length" aria-labelledby="titulo-sin-enlace">
      <h2 id="titulo-sin-enlace" class="mb-1.5 font-semibold">Saldos sin cuenta enlazada</h2>
      <p class="mb-2 text-sm text-tierra-600 dark:text-tierra-300">
        Estos saldos no se pudieron comparar porque su rol no tiene cuenta. Enlácelos en «Enlaces contables».
      </p>
      <ul class="space-y-2">
        <li
          v-for="s in cuadraturas.sinEnlace"
          :key="`${s.modulo}-${s.rol}-${s.llave}`"
          class="flex justify-between gap-3 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700"
        >
          <span
            >{{ rotular(s.modulo) }} · {{ rotular(s.rol) }}<template v-if="s.llave"> ({{ s.llave }})</template></span
          >
          <span class="tabular-nums">{{ saldoConPalabra(s.monto) }}</span>
        </li>
      </ul>
    </section>

    <section v-if="cuadraturas.pendientes.length" aria-labelledby="titulo-pendientes">
      <h2 id="titulo-pendientes" class="mb-1.5 font-semibold">Pendientes de los módulos</h2>
      <ul class="space-y-2">
        <li
          v-for="p in cuadraturas.pendientes"
          :key="`${p.modulo}-${p.mensaje}`"
          class="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-800"
        >
          <span class="font-medium">{{ rotular(p.modulo) }}:</span> {{ p.mensaje }}
        </li>
      </ul>
    </section>
  </div>
</template>
