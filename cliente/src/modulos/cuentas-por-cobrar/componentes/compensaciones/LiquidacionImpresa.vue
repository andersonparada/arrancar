<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearMonto, formatearNit } from '@/modulos/core/utilidades/formato';
import {
  ladosImpresos,
  LEYENDA_DEL_CONTADOR,
  textoDelAcuerdo,
} from '../../composables/compensaciones/liquidacion-impresa';
import type { CompensacionConDetalle } from '../../servicios/tipos-de-compensaciones';

/** El papel que firman las dos partes; solo se ve al imprimir. */
const props = defineProps<{ compensacion: CompensacionConDetalle }>();
const sesion = usarSesion();
const empresa = computed(() => ({ nombre: sesion.empresa?.nombre ?? '', nit: sesion.empresa?.nit ?? null }));
const firmantes = computed(() => [empresa.value, props.compensacion]);
</script>

<template>
  <article class="hidden space-y-4 text-sm text-black print:block">
    <header class="border-b border-black pb-2">
      <p class="font-medium">
        {{ empresa.nombre }}<template v-if="empresa.nit"> · NIT {{ formatearNit(empresa.nit) }}</template>
      </p>
      <h1 class="text-lg font-semibold">Liquidación de compensación {{ compensacion.numero }}</h1>
      <p v-if="compensacion.estado === 'anulado'" class="text-lg font-bold">ANULADA</p>
      <p>Acuerdo: {{ compensacion.referenciaDelAcuerdo }}</p>
    </header>
    <p>{{ textoDelAcuerdo(compensacion, empresa) }}</p>
    <section v-for="lado in ladosImpresos(compensacion, empresa.nombre)" :key="lado.titulo">
      <h2 class="font-semibold">{{ lado.titulo }}</h2>
      <table class="w-full border-collapse tabular-nums">
        <thead>
          <tr class="border-b border-black text-right">
            <th class="text-left">Documento</th>
            <th>Se debía</th>
            <th>Retención</th>
            <th>Se compensa</th>
            <th>Queda</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="renglon in lado.renglones" :key="renglon.documentoId" class="text-right">
            <td class="text-left">{{ renglon.etiqueta }}</td>
            <td>{{ formatearMonto(renglon.saldoAnterior) }}</td>
            <td>{{ formatearMonto(renglon.retencion) }}</td>
            <td>{{ formatearMonto(renglon.monto) }}</td>
            <td>{{ formatearMonto(renglon.saldoNuevo) }}</td>
          </tr>
        </tbody>
      </table>
    </section>
    <p class="font-semibold">Total compensado: {{ formatearMonto(compensacion.monto) }}</p>
    <div class="grid grid-cols-2 gap-10 pt-16 break-inside-avoid">
      <div v-for="firmante in firmantes" :key="firmante.nombre" class="border-t border-black pt-1">
        <p>Por {{ firmante.nombre }}</p>
        <p>Nombre:</p>
        <p>DPI:</p>
      </div>
    </div>
    <p class="text-xs">{{ LEYENDA_DEL_CONTADOR }}</p>
  </article>
</template>
