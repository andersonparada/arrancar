<script setup lang="ts">
import { DESTINOS_DE_LO_HECHO } from '../../composables/devoluciones-de-venta/lo-hecho-al-momento';
import { numeroDeDevolucionDeVenta } from '../../composables/saldos/lista-de-devoluciones';
import { formatearCantidadDeInventario, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DevolucionDeVenta } from '../../servicios/devoluciones-de-venta.api';
import type { Venta } from '../../servicios/ventas.api';

/** La hoja que firma quien recibe. Siempre blanca con letra negra, para imprimir. */
defineProps<{ devolucion: DevolucionDeVenta; venta: Venta; empresa: string }>();
const queLePaso = (destino: string) => DESTINOS_DE_LO_HECHO.find((d) => d.valor === destino)?.texto;
</script>

<template>
  <article
    class="mx-auto w-full max-w-xl space-y-4 rounded-xl bg-white p-4 text-sm text-black ring-1 ring-tierra-300 print:max-w-none print:rounded-none print:p-0 print:ring-0"
    aria-label="Constancia de devolución"
  >
    <header class="border-b-2 border-black pb-2">
      <p class="text-lg font-bold break-words">{{ empresa }}</p>
      <h2 class="font-bold">Constancia de devolución {{ numeroDeDevolucionDeVenta(devolucion) }}</h2>
      <p>
        {{ formatearFecha(devolucion.fecha) }} · de la venta {{ venta.numeroImpreso ?? venta.numero }} del
        {{ formatearFecha(venta.fecha) }}
      </p>
      <p class="break-words">Cliente: {{ venta.nombreDelCliente }}</p>
    </header>
    <p v-if="devolucion.estado === 'anulada'" class="border-4 border-double border-black p-2 text-center font-bold">
      ANULADA el {{ formatearFecha(devolucion.fechaDeAnulacion ?? devolucion.fecha) }}:
      {{ devolucion.motivoDeAnulacion }}
    </p>
    <ul class="divide-y divide-black/30 border-y border-black/30">
      <li v-for="linea in devolucion.lineas" :key="linea.lineaDeVentaId" class="flex justify-between gap-3 py-1">
        <span class="min-w-0 break-words">
          {{ formatearCantidadDeInventario(linea.cantidad) }} x {{ linea.descripcion }}
          <span v-if="linea.destinoDeReceta" class="block text-xs">{{ queLePaso(linea.destinoDeReceta) }}</span>
        </span>
        <span class="shrink-0 tabular-nums">{{ formatearMonto(linea.monto) }}</span>
      </li>
    </ul>
    <dl class="space-y-0.5">
      <div class="flex justify-between text-base font-bold">
        <dt>Total devuelto</dt>
        <dd class="tabular-nums">{{ formatearMonto(devolucion.total) }}</dd>
      </div>
      <div v-if="Number(devolucion.aLaDeuda) > 0" class="flex justify-between">
        <dt>Bajó la deuda</dt>
        <dd class="tabular-nums">{{ formatearMonto(devolucion.aLaDeuda) }}</dd>
      </div>
      <div v-if="Number(devolucion.entregado) > 0" class="flex justify-between">
        <dt>Dinero entregado{{ devolucion.referencia ? ` (ref. ${devolucion.referencia})` : '' }}</dt>
        <dd class="tabular-nums">{{ formatearMonto(devolucion.entregado) }}</dd>
      </div>
      <div v-if="Number(devolucion.aFavor) > 0" class="flex justify-between">
        <dt>Quedó a favor</dt>
        <dd class="tabular-nums">{{ formatearMonto(devolucion.aFavor) }}</dd>
      </div>
    </dl>
    <p class="break-words">Motivo: {{ devolucion.motivo }}</p>
    <div class="grid gap-8 pt-8 sm:grid-cols-2 print:grid-cols-2">
      <p class="border-t border-black pt-1">Firma de quien recibe: {{ devolucion.recibidoPor }}</p>
      <p class="border-t border-black pt-1">Firma de quien entrega</p>
    </div>
    <p v-if="devolucion.clase === 'control'" class="font-bold">Constancia de control interno. No es nota de crédito.</p>
  </article>
</template>
