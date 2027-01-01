<script setup lang="ts">
import { computed } from 'vue';
import { Printer, Share2 } from 'lucide-vue-next';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { usarPapelImpreso } from '@/modulos/core/composables/usar-papel-impreso';
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import {
  formatearCantidadDeInventario,
  formatearFecha,
  formatearFechaHora,
  formatearMonto,
} from '@/modulos/core/utilidades/formato';
import {
  atendio,
  clienteDelComprobante,
  fechasDeLaVenta,
  LEYENDA_DE_CONTROL,
  marcasDeLaVenta,
  textoDelComprobante,
} from '../composables/comprobante-de-venta';
import type { Venta } from '../servicios/ventas.api';

/**
 * El comprobante de control, con su leyenda fija. No lleva IVA, NIT ni saldos. Imprimir usa el papel de la forma de venta
 * y Compartir manda el texto por WhatsApp (o lo copia si el equipo no puede compartir).
 */
const props = defineProps<{
  venta: Venta;
  empresa: string;
  titulo: string;
  plantilla: 'ticket_58' | 'ticket_80' | 'media_carta';
  reimpresion: boolean;
}>();

const avisos = usarAvisos();
const PAPEL = {
  ticket_58: '@page { size: 58mm auto; margin: 2mm }',
  ticket_80: '@page { size: 80mm auto; margin: 3mm }',
  media_carta: '@page { size: 140mm 216mm; margin: 10mm }',
};
usarPapelImpreso(() => PAPEL[props.plantilla]);

const fechas = computed(() => fechasDeLaVenta(props.venta, { fecha: formatearFecha, fechaHora: formatearFechaHora }));
const anulada = computed(() => props.venta.estado === 'anulada');
const lineasDelDetalle = computed(() => props.venta.lineas.filter((linea) => linea.lineaDeComboId === null));
const vuelto = computed(() =>
  centavosATexto(props.venta.pagos.reduce((suma, pago) => suma + (aCentavos(pago.vuelto ?? '0') ?? 0), 0)),
);
const ancho = computed(() => (props.plantilla === 'media_carta' ? 'max-w-xl' : 'max-w-sm'));

const imprimir = () => window.print();

async function compartir(): Promise<void> {
  const formato = {
    monto: (texto: string) => formatearMonto(texto),
    fechaHora: formatearFechaHora,
    fecha: formatearFecha,
    cantidad: (texto: string) => formatearCantidadDeInventario(texto),
  };
  const texto = textoDelComprobante(
    { empresa: props.empresa, titulo: props.titulo, venta: props.venta, reimpresion: props.reimpresion },
    formato,
  ).join('\n');
  if (!navigator.share) {
    await navigator.clipboard?.writeText(texto);
    avisos.exito('Texto copiado. Péguelo en WhatsApp o en un mensaje.');
    return;
  }
  await navigator.share({ title: props.titulo, text: texto }).catch(() => undefined);
}
</script>

<template>
  <section aria-label="Comprobante de venta" class="space-y-4">
    <article
      class="relative mx-auto w-full space-y-3 rounded-xl bg-white p-4 text-sm text-tierra-900 shadow-sm ring-1 ring-tierra-200 print:max-w-none print:rounded-none print:p-0 print:shadow-none print:ring-0 dark:bg-tierra-800 dark:text-tierra-50 dark:ring-tierra-700 print:dark:bg-white print:dark:text-black"
      :class="ancho"
    >
      <header class="space-y-1 text-center">
        <p class="text-base font-bold">{{ empresa }}</p>
        <p class="font-semibold">{{ titulo }} No. {{ venta.numeroImpreso ?? venta.numero }}</p>
        <p class="text-xs">{{ fechas.cuando }} · {{ atendio(venta) }}</p>
        <p v-if="fechas.anotada" class="text-xs">{{ fechas.anotada }}</p>
        <p v-if="clienteDelComprobante(venta)" class="break-words">{{ clienteDelComprobante(venta) }}</p>
        <p v-for="marca in marcasDeLaVenta(venta)" :key="marca" class="font-semibold">{{ marca }}</p>
        <p v-if="reimpresion" class="font-semibold uppercase">Reimpresión</p>
        <InsigniaBase v-if="anulada" tono="rojo" class="print:border print:border-black">ANULADO</InsigniaBase>
      </header>
      <ul class="divide-y divide-tierra-100 border-y border-tierra-200 dark:divide-tierra-700 dark:border-tierra-700">
        <li v-for="linea in lineasDelDetalle" :key="linea.id" class="flex justify-between gap-2 py-1.5">
          <span class="min-w-0 break-words">
            {{ linea.descripcion }}
            <span class="block text-xs opacity-70">
              {{ formatearCantidadDeInventario(linea.cantidad, linea.unidad) }} x
              {{ formatearMonto(linea.precioUnitario) }}
              <template v-if="linea.porMonto"> · vendido por monto</template>
            </span>
          </span>
          <span class="shrink-0 tabular-nums">{{ formatearMonto(linea.total) }}</span>
        </li>
      </ul>
      <dl class="space-y-0.5">
        <div v-if="Number(venta.descuento) > 0" class="flex justify-between">
          <dt>Descuento</dt>
          <dd class="tabular-nums">-{{ formatearMonto(venta.descuento) }}</dd>
        </div>
        <div class="flex justify-between text-base font-bold">
          <dt>Total</dt>
          <dd class="tabular-nums">{{ formatearMonto(venta.total) }}</dd>
        </div>
        <div v-for="pago in venta.pagos" :key="pago.id" class="flex justify-between text-xs">
          <dt>{{ pago.medio }}{{ pago.recibido ? ` (recibido ${formatearMonto(pago.recibido)})` : '' }}</dt>
          <dd class="tabular-nums">{{ formatearMonto(pago.monto) }}</dd>
        </div>
        <div v-if="Number(vuelto) > 0" class="flex justify-between text-xs font-semibold">
          <dt>Vuelto</dt>
          <dd class="tabular-nums">{{ formatearMonto(vuelto) }}</dd>
        </div>
      </dl>
      <p class="border-t border-tierra-200 pt-2 text-center text-xs dark:border-tierra-700">{{ LEYENDA_DE_CONTROL }}</p>
    </article>

    <div class="flex flex-wrap justify-center gap-2 print:hidden">
      <BotonBase :icono="Printer" @click="imprimir">Imprimir</BotonBase>
      <BotonBase variante="secundario" :icono="Share2" @click="compartir">Compartir</BotonBase>
      <slot name="acciones" />
    </div>
  </section>
</template>
