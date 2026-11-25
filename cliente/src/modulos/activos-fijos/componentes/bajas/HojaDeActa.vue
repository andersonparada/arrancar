<script setup lang="ts">
import { formatearFecha, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import { nombreDeLaCausa, numeroDelActa, TIPOS_DE_ACTA, tituloDelActa } from '../../composables/bajas/edicion-del-acta';
import type { Baja } from '../../servicios/bajas.api';
import DatosDeLaVentaEnElActa from './DatosDeLaVentaEnElActa.vue';

/** La hoja del acta como se imprime: el bien, la causa, las cifras de la baja, la venta si la hubo y las firmas. */
defineProps<{ baja: Baja }>();

const identificacion = (baja: Baja): string =>
  [
    baja.activo.marca,
    baja.activo.modelo,
    baja.activo.numeroDeSerie && `Serie ${baja.activo.numeroDeSerie}`,
    baja.activo.placa && `Placa ${baja.activo.placa}`,
  ]
    .filter(Boolean)
    .join(' · ');
</script>

<template>
  <article
    class="mx-auto max-w-3xl space-y-5 rounded-2xl border border-tierra-200 bg-white p-4 text-tierra-900 sm:p-8 dark:border-tierra-700 dark:bg-tierra-800 dark:text-tierra-100 print:max-w-none print:rounded-none print:border-0 print:p-0"
    :aria-label="tituloDelActa(baja.acto.causa)"
  >
    <p
      v-if="baja.estado === 'anulada'"
      class="rounded-lg border border-red-700 p-2 text-center text-sm font-semibold uppercase text-red-700 dark:text-red-400"
      role="status"
    >
      Acta anulada<template v-if="baja.motivoDeAnulacion"> · {{ baja.motivoDeAnulacion }}</template>
    </p>
    <header class="flex flex-wrap items-baseline justify-between gap-2 border-b border-tierra-300 pb-3">
      <h2 class="text-xl font-semibold">{{ tituloDelActa(baja.acto.causa) }}</h2>
      <p class="text-sm tabular-nums">
        Acta No. <strong>{{ numeroDelActa(baja.anioDeNumero, baja.numero) }}</strong>
      </p>
    </header>

    <dl class="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      <div>
        <dt class="text-xs text-tierra-500">Fecha</dt>
        <dd>{{ formatearFecha(baja.fecha) }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Causa</dt>
        <dd>{{ nombreDeLaCausa(baja.acto.causa) }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Autoriza</dt>
        <dd>{{ baja.autorizadaPor }}</dd>
      </div>
      <div v-if="baja.tipoDeActa">
        <dt class="text-xs text-tierra-500">Tipo de acta</dt>
        <dd>{{ TIPOS_DE_ACTA[baja.tipoDeActa] }}</dd>
      </div>
      <div class="sm:col-span-2">
        <dt class="text-xs text-tierra-500">Qué pasó con el bien</dt>
        <dd class="whitespace-pre-line break-words">{{ baja.descripcion }}</dd>
      </div>
      <div v-if="baja.destinoDelBien" class="sm:col-span-2">
        <dt class="text-xs text-tierra-500">Destino del bien</dt>
        <dd>{{ baja.destinoDelBien }}</dd>
      </div>
      <div v-if="baja.numeroDeDenuncia">
        <dt class="text-xs text-tierra-500">Número de denuncia</dt>
        <dd>{{ baja.numeroDeDenuncia }}</dd>
      </div>
    </dl>

    <section aria-label="Bienes" class="space-y-1 border-y border-tierra-300 py-2 text-sm">
      <p>
        <strong class="tabular-nums">{{ baja.activo.codigo }}</strong> · {{ baja.activo.descripcion }}
        <template v-if="baja.activo.cantidad > 1"> (cantidad {{ baja.activo.cantidad }})</template>
      </p>
      <p class="text-xs text-tierra-500">
        {{ baja.activo.claseNombre }}<template v-if="identificacion(baja)"> · {{ identificacion(baja) }}</template>
      </p>
      <ul v-if="baja.componentes.length > 0" aria-label="Componentes que se dieron de baja con el bien" class="pt-1">
        <li v-for="componente in baja.componentes" :key="componente.activoId">
          Con su componente <strong class="tabular-nums">{{ componente.codigo }}</strong> ·
          {{ componente.descripcion }}
        </li>
      </ul>
    </section>

    <dl class="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4" aria-label="Cifras a la fecha de la baja">
      <div>
        <dt class="text-xs text-tierra-500">Costo</dt>
        <dd class="tabular-nums">{{ formatearMonto(baja.acto.costo) }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Depreciación acumulada</dt>
        <dd class="tabular-nums">{{ formatearMonto(baja.acto.depreciacionAcumuladaContable) }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Valor en libros</dt>
        <dd class="tabular-nums">{{ formatearMonto(baja.acto.valorEnLibros) }}</dd>
      </div>
      <div v-if="baja.acto.causa !== 'venta'">
        <dt class="text-xs text-tierra-500">Costo fiscal</dt>
        <dd class="tabular-nums">{{ formatearMonto(baja.acto.costoFiscal) }}</dd>
      </div>
    </dl>

    <DatosDeLaVentaEnElActa v-if="baja.acto.causa === 'venta'" :baja="baja" />

    <div class="grid grid-cols-1 gap-8 pt-10 text-center text-sm sm:grid-cols-2">
      <div class="border-t border-tierra-900 pt-1 dark:border-tierra-300">Autoriza: {{ baja.autorizadaPor }}</div>
      <div class="border-t border-tierra-900 pt-1 dark:border-tierra-300">
        {{ baja.acto.causa === 'venta' ? `Recibe el comprador: ${formatearTexto(baja.acto.comprador)}` : 'Testigo' }}
      </div>
    </div>
  </article>
</template>
