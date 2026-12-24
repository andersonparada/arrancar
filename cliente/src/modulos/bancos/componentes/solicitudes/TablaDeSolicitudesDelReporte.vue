<script setup lang="ts">
import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import { formatearFecha, formatearFechaHora, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import { NOMBRE_DE_ESTADO, NOMBRE_DE_TIPO } from '../../composables/solicitudes/detalles-de-solicitud';
import { textoDeTiempo } from '../../composables/solicitudes/filtros-del-reporte-de-solicitudes';
import type { FilaDelReporteDeSolicitudes } from '../../servicios/reporte-de-solicitudes.api';

/** Cada solicitud con quién la pidió, quién la aprobó y cuánto tardó; la tabla se desliza dentro de su tarjeta. */
defineProps<{ filas: FilaDelReporteDeSolicitudes[] }>();

const destino = (fila: FilaDelReporteDeSolicitudes): string =>
  formatearTexto(fila.beneficiario ?? fila.cuentaDestinoNombre);
</script>

<template>
  <div
    class="overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 print:overflow-visible print:shadow-none print:ring-0 dark:bg-tierra-800/60 dark:ring-tierra-700"
  >
    <table class="w-full min-w-[62rem] text-left text-sm">
      <caption class="sr-only">
        Solicitudes de pago con sus aprobaciones y tiempos
      </caption>
      <thead class="border-b border-tierra-100 text-xs tracking-wide text-tierra-500 uppercase dark:border-tierra-700">
        <tr>
          <th scope="col" class="px-4 py-3 font-medium">No.</th>
          <th scope="col" class="px-4 py-3 font-medium">Tipo</th>
          <th scope="col" class="px-4 py-3 font-medium">Fecha</th>
          <th scope="col" class="px-4 py-3 font-medium">Cuenta y destino</th>
          <th scope="col" class="px-4 py-3 text-right font-medium">Monto</th>
          <th scope="col" class="px-4 py-3 font-medium">Pidió</th>
          <th scope="col" class="px-4 py-3 font-medium">Aprobó</th>
          <th scope="col" class="px-4 py-3 font-medium">Estado</th>
          <th scope="col" class="px-4 py-3 font-medium">Tiempo</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
        <tr v-for="fila in filas" :key="`${fila.anioDeNumero}-${fila.numero}`">
          <td class="px-4 py-2.5 whitespace-nowrap">{{ numeroConAnio(fila.numero, fila.anioDeNumero, '/') }}</td>
          <td class="px-4 py-2.5 whitespace-nowrap">{{ NOMBRE_DE_TIPO[fila.tipo] }}</td>
          <td class="px-4 py-2.5 whitespace-nowrap">{{ formatearFecha(fila.fecha) }}</td>
          <td class="px-4 py-2.5">
            {{ fila.cuentaBancariaNombre }}
            <span class="block text-xs text-tierra-500 dark:text-tierra-300">{{ destino(fila) }}</span>
          </td>
          <td class="px-4 py-2.5 text-right whitespace-nowrap">{{ formatearMonto(fila.monto) }}</td>
          <td class="px-4 py-2.5">
            {{ fila.solicitadaPorNombre }}
            <span class="block text-xs text-tierra-500 dark:text-tierra-300">
              {{ formatearFechaHora(fila.solicitadaEn) }}
            </span>
          </td>
          <td class="px-4 py-2.5">{{ fila.aprobadores.length ? fila.aprobadores.join(', ') : '—' }}</td>
          <td class="px-4 py-2.5">
            {{ NOMBRE_DE_ESTADO[fila.estado] }}
            <span v-if="fila.motivo" class="block text-xs text-tierra-500 dark:text-tierra-300">
              {{ fila.motivo }}
            </span>
          </td>
          <td class="px-4 py-2.5 whitespace-nowrap">{{ textoDeTiempo(fila.horasParaResolver) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
