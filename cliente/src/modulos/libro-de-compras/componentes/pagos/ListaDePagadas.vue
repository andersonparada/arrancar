<script setup lang="ts">
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { facturaDeLaCompra } from '../../composables/pagos/datos-de-compras-pagadas';
import type { ListaDeComprasPagadas } from '../../servicios/pagos.api';
import {
  FORMAS,
  SITUACIONES,
  TONOS_DE_SITUACION,
  VENTANA_DE_COMPRAS_PAGADAS as textos,
} from '../../textos-de-compras-pagadas';
import ContenedorDeTabla from '../analisis/ContenedorDeTabla.vue';

/** En el celular, tarjetas; en pantalla ancha y en papel, tabla. El total siempre a la vista. */
defineProps<{ lista: ListaDeComprasPagadas }>();
const ficha = (documentoId: string) => ({ name: 'libro-de-compras.documentos.ficha', params: { documentoId } });
const fecha = (valor: string | null) => (valor ? formatearFecha(valor) : '—');
</script>

<template>
  <div class="space-y-3">
    <p class="text-sm font-semibold">{{ textos.total }}: {{ formatearMonto(lista.total) }}</p>
    <ul class="space-y-2 sm:hidden print:hidden">
      <li v-for="fila in lista.filas" :key="fila.documentoId">
        <RouterLink
          :to="ficha(fila.documentoId)"
          class="block rounded-2xl bg-white p-4 ring-1 ring-tierra-200/70 focus-visible:outline-2 dark:bg-tierra-800/60 dark:ring-tierra-700"
        >
          <span class="flex items-start justify-between gap-2">
            <span class="min-w-0 font-semibold break-words">{{ fila.proveedorNombre }}</span>
            <span class="shrink-0 font-semibold tabular-nums">{{ formatearMonto(fila.total) }}</span>
          </span>
          <span class="block text-sm text-tierra-600 dark:text-tierra-300">
            {{ facturaDeLaCompra(fila) }} · emitida {{ fecha(fila.fechaEmision) }}
          </span>
          <span class="block text-sm text-tierra-600 dark:text-tierra-300">
            {{ fila.forma ? `${FORMAS[fila.forma]} · ${fecha(fila.fechaDePago)}` : 'Sin pago' }}
            <template v-if="fila.usuarioNombre"> · {{ fila.usuarioNombre }}</template>
          </span>
          <span class="mt-2 flex flex-wrap gap-1.5">
            <InsigniaBase :tono="TONOS_DE_SITUACION[fila.situacion]">{{ SITUACIONES[fila.situacion] }}</InsigniaBase>
            <InsigniaBase v-if="fila.sinBancarizar" tono="trigo">Efectivo sin bancarizar</InsigniaBase>
          </span>
        </RouterLink>
      </li>
    </ul>
    <ContenedorDeTabla :etiqueta="textos.titulo" class="hidden sm:block print:block">
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b border-tierra-200 text-left dark:border-tierra-700">
            <th v-for="columna in textos.columnas" :key="columna" scope="col" class="px-3 py-2">{{ columna }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="fila in lista.filas"
            :key="fila.documentoId"
            class="border-b border-tierra-100 dark:border-tierra-800"
          >
            <td class="px-3 py-2">
              <RouterLink :to="ficha(fila.documentoId)" class="font-medium underline">
                {{ facturaDeLaCompra(fila) }}
              </RouterLink>
            </td>
            <td class="px-3 py-2">{{ fila.proveedorNombre }}</td>
            <td class="px-3 py-2">{{ fecha(fila.fechaEmision) }}</td>
            <td class="px-3 py-2">{{ fecha(fila.fechaDePago) }}</td>
            <td class="px-3 py-2">
              {{ fila.forma ? FORMAS[fila.forma] : '—' }}
              <span v-if="fila.sinBancarizar" class="block text-xs">Sin bancarizar</span>
            </td>
            <td class="px-3 py-2">{{ fila.usuarioNombre ?? '—' }}</td>
            <td class="px-3 py-2 text-right tabular-nums">{{ formatearMonto(fila.total) }}</td>
            <td class="px-3 py-2 text-right tabular-nums">{{ formatearMonto(fila.saldo) }}</td>
            <td class="px-3 py-2">{{ SITUACIONES[fila.situacion] }}</td>
          </tr>
        </tbody>
      </table>
    </ContenedorDeTabla>
  </div>
</template>
