<script setup lang="ts">
import { formatearCantidadDeInventario, formatearFecha } from '@/modulos/core/utilidades/formato';
import {
  detalleDeRenglon,
  ETIQUETAS_DE_ESTADO_DE_BOLETA,
  textoDeRecepcion,
} from '../../composables/traslados/boleta-de-traslado';
import type { BoletaDeTraslado } from '../../servicios/traslados.api';

/**
 * La boleta de traslado en una hoja carta, siempre blanca con letra negra (también en modo oscuro). No lleva ningún
 * costo. El estado va escrito (no solo en color) para que se entienda impresa en blanco y negro.
 */
defineProps<{ boleta: BoletaDeTraslado; empresa: string }>();
const linea = 'mt-10 border-t border-black pt-1 text-xs';
</script>

<template>
  <article
    class="hoja mx-auto w-full max-w-[8.5in] space-y-4 bg-white p-4 text-black ring-1 ring-tierra-300 sm:p-8 print:max-w-none print:p-0 print:ring-0"
    aria-label="Boleta de traslado"
  >
    <header class="flex flex-wrap items-start justify-between gap-2 border-b-2 border-black pb-2">
      <p class="text-lg font-bold">{{ empresa }}</p>
      <p class="border-2 border-black px-3 py-1 text-sm font-bold tracking-wide">BOLETA DE TRASLADO</p>
    </header>

    <p v-if="boleta.estado === 'anulado'" class="border-4 border-double border-black p-2 text-center text-xl font-bold">
      ANULADO
    </p>

    <h2 class="text-xl font-bold">Traslado No. {{ boleta.numero }}</h2>

    <dl class="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2 print:grid-cols-2">
      <div>
        <dt class="inline font-semibold">Fecha:</dt>
        <dd class="ml-1 inline">{{ formatearFecha(boleta.fecha) }}</dd>
      </div>
      <div>
        <dt class="inline font-semibold">Estado:</dt>
        <dd class="ml-1 inline">{{ ETIQUETAS_DE_ESTADO_DE_BOLETA[boleta.estado] }}</dd>
      </div>
      <div>
        <dt class="inline font-semibold">Sale de:</dt>
        <dd class="ml-1 inline">{{ boleta.origen }}</dd>
      </div>
      <div>
        <dt class="inline font-semibold">Va a:</dt>
        <dd class="ml-1 inline">{{ boleta.destino }}</dd>
      </div>
      <div v-if="boleta.entregadoA" class="sm:col-span-2">
        <dt class="inline font-semibold">Lo lleva:</dt>
        <dd class="ml-1 inline">{{ boleta.entregadoA }}</dd>
      </div>
    </dl>

    <table class="w-full border-collapse text-sm">
      <caption class="sr-only">
        Artículos que viajan en el traslado
      </caption>
      <thead>
        <tr class="border-y-2 border-black text-left">
          <th scope="col" class="py-1 pr-2">Artículo</th>
          <th scope="col" class="py-1 text-right">Cantidad</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(renglon, indice) in boleta.renglones" :key="indice" class="border-b border-black/40 align-top">
          <td class="py-1 pr-2">
            {{ renglon.articuloNombre }} <span class="text-xs">({{ renglon.articuloCodigo }})</span>
            <span v-if="detalleDeRenglon(renglon)" class="block text-xs">{{ detalleDeRenglon(renglon) }}</span>
          </td>
          <td class="py-1 text-right whitespace-nowrap">
            {{ formatearCantidadDeInventario(renglon.cantidad, renglon.unidadBaseNombre) }}
          </td>
        </tr>
      </tbody>
    </table>

    <p v-if="boleta.observaciones" class="text-sm">
      <span class="font-semibold">Observaciones:</span> {{ boleta.observaciones }}
    </p>

    <p class="text-sm"><span class="font-semibold">Recepción:</span> {{ textoDeRecepcion(boleta) }}</p>

    <div class="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2 print:grid-cols-2">
      <p :class="linea">
        Entrega<template v-if="boleta.entregadoPor"> ({{ boleta.entregadoPor }})</template>: nombre, firma y fecha
      </p>
      <p :class="linea">
        Recibe<template v-if="boleta.recibidoPor"> ({{ boleta.recibidoPor }})</template>: nombre, firma y fecha
      </p>
    </div>
  </article>
</template>
