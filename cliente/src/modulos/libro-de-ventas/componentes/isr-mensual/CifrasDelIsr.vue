<script setup lang="ts">
import { computed } from 'vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { estadoDelVencimiento, hayIsrPorPagar } from '../../composables/isr-mensual/datos-del-isr';
import type { IsrMensual } from '../../servicios/isr-mensual.api';
import { CIFRAS_DEL_ISR as textos } from '../../textos-del-isr';

/** Las cifras del mes tal como las pide el formulario del SAT, el impuesto a pagar y su vencimiento. */
const props = defineProps<{ isr: IsrMensual; hoy: string }>();
const vencimiento = computed(() => estadoDelVencimiento(props.isr, props.hoy));
const clasesDelTitulo = 'text-xs font-semibold uppercase tracking-wide text-tierra-600 dark:text-tierra-300';
const clasesDeAyuda = 'mt-1 text-xs text-tierra-600 dark:text-tierra-300';
const clasesDelMonto = 'mt-2 text-2xl font-semibold tabular-nums';
</script>

<template>
  <section aria-label="Cifras del mes" class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
    <TarjetaBase>
      <h3 :class="clasesDelTitulo">{{ textos.rentasTotales }}</h3>
      <p :class="clasesDelMonto">{{ formatearMonto(isr.rentasTotales) }}</p>
      <p :class="clasesDeAyuda">{{ textos.rentasTotalesAyuda }}</p>
    </TarjetaBase>
    <TarjetaBase>
      <h3 :class="clasesDelTitulo">{{ textos.conRetencion }}</h3>
      <p :class="clasesDelMonto">{{ formatearMonto(isr.rentasConRetencion) }}</p>
      <p :class="clasesDeAyuda">{{ textos.conRetencionAyuda }}</p>
    </TarjetaBase>
    <TarjetaBase>
      <h3 :class="clasesDelTitulo">{{ textos.pagoDirecto }}</h3>
      <p :class="clasesDelMonto">{{ formatearMonto(isr.rentasDePagoDirecto) }}</p>
      <p :class="clasesDeAyuda">{{ textos.pagoDirectoAyuda }}</p>
    </TarjetaBase>
    <TarjetaBase class="ring-2 ring-campo-600/40 dark:ring-campo-400/40">
      <h3 :class="clasesDelTitulo">{{ textos.impuesto }}</h3>
      <p :class="clasesDelMonto">{{ formatearMonto(isr.impuestoDelPagoDirecto) }}</p>
      <p :class="clasesDeAyuda">
        {{ hayIsrPorPagar(isr) ? textos.impuestoAyuda : textos.nadaQuePagar }}
      </p>
    </TarjetaBase>
    <TarjetaBase>
      <h3 :class="clasesDelTitulo">{{ textos.vencimiento }}</h3>
      <p :class="clasesDelMonto">{{ formatearFecha(isr.vencimiento) }}</p>
      <p class="mt-1">
        <InsigniaBase :tono="vencimiento.tono">{{ vencimiento.texto }}</InsigniaBase>
      </p>
      <p :class="clasesDeAyuda">{{ textos.vencimientoAyuda }}</p>
    </TarjetaBase>
    <TarjetaBase>
      <h3 :class="clasesDelTitulo">{{ textos.exentas }}</h3>
      <p :class="clasesDelMonto">{{ formatearMonto(isr.ventasExentasDeIva) }}</p>
      <p :class="clasesDeAyuda">{{ textos.exentasAyuda }}</p>
    </TarjetaBase>
  </section>
</template>
