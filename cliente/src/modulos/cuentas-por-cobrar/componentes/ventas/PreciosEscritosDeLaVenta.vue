<script setup lang="ts">
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Venta } from '../../servicios/ventas.api';

/** Solo en la ficha, nunca en el comprobante: qué líneas se vendieron a un precio distinto del normal. */
const props = defineProps<{ venta: Venta }>();
const escritas = computed(() => props.venta.lineas.filter((linea) => !!linea.precioDeReferencia));
</script>

<template>
  <TarjetaBase v-if="escritas.length > 0" class="space-y-1 text-sm print:hidden">
    <h2 class="font-semibold">Precio escrito al vender</h2>
    <ul>
      <li v-for="linea in escritas" :key="linea.id">
        {{ linea.descripcion }}: {{ formatearMonto(linea.precioUnitario) }}. Precio escrito; normal
        {{ formatearMonto(linea.precioDeReferencia!) }}
      </li>
    </ul>
  </TarjetaBase>
</template>
