<script setup lang="ts">
import { computed, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { VentaCubierta } from '../../servicios/ligas.api';

/** Las ventas ya anotadas sin factura que cubre esta. `sinDetalle`: no se pueden mostrar (sin permiso o de otra caja). */
const props = defineProps<{ ventas: VentaCubierta[]; faltan: boolean }>();
/** La factura del día cubre cientos: se muestran las primeras y el resto al pedirlo. */
const PRIMERAS = 20;
const todas = ref(false);
const aLaVista = computed(() => (todas.value ? props.ventas : props.ventas.slice(0, PRIMERAS)));
</script>

<template>
  <div class="space-y-2 text-sm">
    <p class="text-tierra-600 dark:text-tierra-300">
      Estas ventas ya estaban anotadas: la factura no las vuelve a contar ni a cobrar.
    </p>
    <ul v-if="ventas.length" class="divide-y divide-tierra-100 dark:divide-tierra-800">
      <li v-for="venta in aLaVista" :key="venta.ventaId">
        <RouterLink
          :to="{ name: 'cuentas-por-cobrar.venta', params: { ventaId: venta.ventaId } }"
          class="flex min-h-11 flex-wrap items-center justify-between gap-2 py-2 text-campo-700 underline dark:text-campo-300"
        >
          <span>Venta n.º {{ venta.numero }} del {{ formatearFecha(venta.fecha) }}</span>
          <span class="tabular-nums">{{ formatearMonto(venta.total) }}</span>
        </RouterLink>
      </li>
    </ul>
    <BotonBase v-if="!todas && ventas.length > PRIMERAS" variante="fantasma" @click="todas = true">
      Ver las {{ ventas.length }}
    </BotonBase>
    <p v-if="faltan" class="text-tierra-600 dark:text-tierra-300">
      {{ ventas.length ? 'Cubre además ventas que usted no puede ver.' : 'Son ventas que usted no puede ver.' }}
    </p>
  </div>
</template>
