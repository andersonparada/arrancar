<script setup lang="ts">
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Venta } from '../../servicios/ventas.api';

/** La venta anotada sin factura que ya la tiene: cuál es, cómo verla y qué hacer para anular o devolver. */
const props = defineProps<{ venta: Venta }>();
const sesion = usarSesion();
const factura = computed(() => props.venta.facturaLigada!);
const nombre = computed(() => [factura.value.serie, factura.value.numero].filter(Boolean).join('-'));
const conLibro = computed(() => sesion.moduloActivo('libro-de-ventas'));
</script>

<template>
  <TarjetaBase class="print:hidden">
    <h2 class="font-semibold">Factura {{ nombre }} del {{ formatearFecha(factura.fecha) }}</h2>
    <p class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
      Esta venta ya tiene factura. Para anularla o devolver mercadería, primero anule la factura: la venta vuelve a
      quedar sin factura.
    </p>
    <RouterLink
      v-if="conLibro && sesion.puede('libro-de-ventas.documentos.ver')"
      :to="{ name: 'libro-de-ventas.documentos.ficha', params: { documentoId: factura.documentoId } }"
      class="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-campo-700 underline dark:text-campo-300"
    >
      Ver la factura
    </RouterLink>
  </TarjetaBase>
</template>
