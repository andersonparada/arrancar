<script setup lang="ts">
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { VentaSinFactura } from '../../servicios/ventas-sin-factura.api';

defineProps<{ venta: VentaSinFactura }>();
const sesion = usarSesion();
</script>

<template>
  <article class="space-y-1 rounded-xl bg-white p-3 ring-1 ring-tierra-200 dark:bg-tierra-900 dark:ring-tierra-700">
    <p class="flex flex-wrap items-center justify-between gap-2">
      <RouterLink
        v-if="sesion.puede('cuentas-por-cobrar.ventas.ver')"
        class="font-semibold underline underline-offset-2"
        :to="{ name: 'cuentas-por-cobrar.venta', params: { ventaId: venta.ventaId } }"
      >
        Venta {{ venta.numero }}
      </RouterLink>
      <strong v-else>Venta {{ venta.numero }}</strong>
      <strong class="tabular-nums">{{ formatearMonto(venta.total) }}</strong>
    </p>
    <p class="text-sm break-words">
      {{ venta.nombreDelCliente }} · entregada el {{ formatearFecha(venta.fechaDeEntrega) }}
    </p>
    <p class="flex flex-wrap gap-2 text-sm">
      <span>IVA a anotar: {{ formatearMonto(venta.ivaExigible) }}</span>
      <InsigniaBase v-if="venta.estadoFiscal === 'rechazado'" tono="rojo">Rechazada</InsigniaBase>
      <InsigniaBase v-if="venta.todaviaNoExigible" tono="tierra">IVA todavía no exigible</InsigniaBase>
      <InsigniaBase v-if="venta.ajustada" tono="campo">Ya ajustada</InsigniaBase>
    </p>
  </article>
</template>
