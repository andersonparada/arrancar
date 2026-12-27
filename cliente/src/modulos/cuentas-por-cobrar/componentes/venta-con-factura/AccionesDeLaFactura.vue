<script setup lang="ts">
import { Ban } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import AccionesDeLaVenta from '../ventas/AccionesDeLaVenta.vue';

/** Lo que se hace desde una venta con factura: sus recibos, registrar otra o anularla. */
defineProps<{ ventaId: string; conRecibos: boolean; anulable: boolean; devolvible?: boolean }>();
defineEmits<{ anular: [] }>();
const sesion = usarSesion();
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <AccionesDeLaVenta :venta-id="ventaId" :por-entregar="false" :con-recibos="conRecibos" :devolvible="devolvible" />
    <RouterLink
      v-if="sesion.puede('cuentas-por-cobrar.ventas.crear') && sesion.puede('cuentas-por-cobrar.dte.transcribir')"
      class="inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-medium ring-1 ring-tierra-200 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:ring-tierra-700"
      :to="{ name: 'cuentas-por-cobrar.venta-con-factura' }"
    >
      Registrar otra factura
    </RouterLink>
    <BotonBase
      v-if="anulable"
      v-permiso="'cuentas-por-cobrar.ventas.anular'"
      variante="peligro"
      :icono="Ban"
      @click="$emit('anular')"
    >
      Anular
    </BotonBase>
  </div>
</template>
