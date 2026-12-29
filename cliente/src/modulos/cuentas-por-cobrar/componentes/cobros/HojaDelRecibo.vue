<script setup lang="ts">
import { computed } from 'vue';
import { formatearFecha, formatearMonto, formatearNit } from '@/modulos/core/utilidades/formato';
import {
  formaDeRecibirElDinero,
  seccionesDelRecibo,
  textoDeLoQueAmpara,
  textoDelAnticipo,
  totalesDelRecibo,
} from '../../composables/cobros/recibo-de-cobro';
import { usarReservaDelRecibo } from '../../composables/intereses/usar-reserva-del-recibo';
import { NOMBRES_DE_ESTADO } from '../../textos-de-cobros';
import type { ReciboDeCobro } from '../../servicios/tipos-de-cobros';

/**
 * Una hoja carta del recibo de cobro o de pago. Siempre blanca con letra negra (también en modo oscuro); «ANULADO» es texto, no
 * color. No es un documento tributario: la leyenda es la que manda el servidor, y las retenciones y las diferencias
 * perdonadas van aparte, nunca como descuento.
 */
const props = defineProps<{
  recibo: ReciboDeCobro;
  empresa: { nombre: string; nit: string | null } | null;
  rotulo: string;
  /** Se imprime otra vez, no al emitirlo. */
  reimpresion?: boolean;
}>();
const { reserva, fallo: sinReserva } = usarReservaDelRecibo(props.recibo.cobroId);
const secciones = computed(() => seccionesDelRecibo(props.recibo));
const totales = computed(() => totalesDelRecibo(props.recibo));
const anticipo = computed(() => (props.recibo.anticipo ? textoDelAnticipo(props.recibo.anticipo) : []));
const linea = 'mt-8 border-t border-black pt-1 text-xs';
</script>

<template>
  <article
    class="hoja mx-auto w-full max-w-[8.5in] space-y-4 bg-white p-4 text-black ring-1 ring-tierra-300 sm:p-8 print:max-w-none print:p-0 print:ring-0"
    :aria-label="rotulo"
  >
    <header class="flex flex-wrap items-start justify-between gap-2 border-b-2 border-black pb-2">
      <div v-if="empresa">
        <p class="text-lg font-bold">{{ empresa.nombre }}</p>
        <!-- El recibo de pago es de control: como el comprobante, no lleva el NIT del emisor. -->
        <p v-if="empresa.nit && recibo.claseDeRecibo === 'cobro'" class="text-sm">
          NIT {{ formatearNit(empresa.nit) }}
        </p>
      </div>
      <div class="text-right">
        <p class="border-2 border-black px-3 py-1 text-sm font-bold tracking-wide">{{ rotulo }}</p>
        <p v-if="reimpresion" class="mt-1 text-sm font-semibold uppercase">Reimpresión</p>
      </div>
    </header>

    <p
      v-if="recibo.estado !== 'vigente'"
      class="border-4 border-double border-black p-2 text-center text-xl font-bold"
      role="alert"
    >
      {{ NOMBRES_DE_ESTADO[recibo.estado].toUpperCase() }}
      <span v-if="recibo.rechazo" class="block text-sm font-normal">
        El banco rechazó el cheque el {{ formatearFecha(recibo.rechazo.fecha) }}: {{ recibo.rechazo.motivo }}
      </span>
    </p>

    <h2 class="text-xl font-bold">{{ recibo.titulo }} No. {{ recibo.numeroImpreso ?? 's/n' }}</h2>

    <dl class="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
      <div>
        <dt class="inline font-semibold">Recibimos de:</dt>
        <dd class="ml-1 inline">{{ recibo.clienteNombre }}</dd>
      </div>
      <div>
        <dt class="inline font-semibold">Fecha:</dt>
        <dd class="ml-1 inline">{{ formatearFecha(recibo.fecha) }}</dd>
      </div>
      <div class="sm:col-span-2">
        <dt class="inline font-semibold">Forma:</dt>
        <dd class="ml-1 inline">{{ formaDeRecibirElDinero(recibo) }}</dd>
      </div>
      <div class="sm:col-span-2">
        <dt class="inline font-semibold">La suma de:</dt>
        <dd class="ml-1 inline">{{ recibo.montoEnLetras }}</dd>
      </div>
    </dl>

    <section v-for="{ titulo, lineas } in secciones" :key="titulo" class="space-y-1">
      <h3 class="text-sm font-bold">{{ titulo }}</h3>
      <ul class="text-sm">
        <li
          v-for="renglon in lineas"
          :key="renglon.id"
          class="flex justify-between gap-4 border-b border-black/30 py-1"
        >
          <span class="min-w-0 break-words">{{ textoDeLoQueAmpara(renglon) }}</span>
          <span class="shrink-0">{{ formatearMonto(renglon.monto) }}</span>
        </li>
      </ul>
    </section>

    <div class="space-y-1">
      <p class="text-lg font-bold">Total recibido {{ formatearMonto(recibo.monto) }}</p>
      <p v-if="totales.conRetenciones" class="text-sm">
        Con las retenciones de {{ formatearMonto(totales.retenido) }}, el recibo cubre
        {{ formatearMonto(totales.cubierto) }}.
      </p>
      <p v-if="Number(recibo.saldoAFavor) > 0" class="text-sm">
        Quedan {{ formatearMonto(recibo.saldoAFavor) }} a favor del cliente.
      </p>
    </div>
    <p v-if="recibo.esAnticipo" class="text-sm font-bold">Anticipo</p>
    <p v-for="texto in anticipo" :key="texto" class="text-sm">{{ texto }}</p>
    <dl v-if="recibo.saldoAnterior !== null && recibo.saldoNuevo !== null" class="text-sm">
      <div>
        <dt class="inline font-semibold">Saldo anterior:</dt>
        <dd class="ml-1 inline">{{ formatearMonto(recibo.saldoAnterior) }}</dd>
      </div>
      <div>
        <dt class="inline font-semibold">Saldo nuevo:</dt>
        <dd class="ml-1 inline">{{ formatearMonto(recibo.saldoNuevo) }}</dd>
      </div>
    </dl>
    <p v-if="reserva" class="text-sm font-semibold">{{ reserva }}</p>
    <p v-else-if="sinReserva" class="text-sm font-semibold text-red-700 print:hidden" role="alert">
      No se pudo revisar si quedan intereses por mora que reservar. Vuelva a abrir el recibo antes de imprimirlo.
    </p>
    <p class="text-sm font-bold">{{ recibo.leyenda }}</p>

    <div class="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
      <p :class="linea">Entrega (cliente)</p>
      <p :class="linea">Recibe (empresa){{ recibo.recibidoPor ? `: ${recibo.recibidoPor}` : '' }}</p>
    </div>
  </article>
</template>
