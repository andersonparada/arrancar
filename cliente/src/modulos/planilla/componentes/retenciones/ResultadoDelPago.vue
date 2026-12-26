<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { numeroDelPago } from '../../composables/orden/numero-del-pago';
import type { PagoDeRetencion } from '../../servicios/retenciones.tipos';
import AvisosDelPago from '../pagos/AvisosDelPago.vue';

/** Lo que conviene saber del pago recién hecho. */
defineProps<{ pago: PagoDeRetencion | null }>();
const emit = defineEmits<{ cerrar: [] }>();
</script>

<template>
  <VentanaModal :abierta="!!pago?.avisos.length" titulo="Pago registrado" @cerrar="emit('cerrar')">
    <div v-if="pago" class="space-y-3 text-sm">
      <AvisosDelPago :avisos="pago.avisos" />
      <RouterLink
        class="font-medium underline"
        :to="{ name: 'planilla.retenciones.pago', params: { pagoId: pago.id } }"
      >
        Abrir el pago {{ numeroDelPago(pago) }}
      </RouterLink>
    </div>
    <template #pie>
      <BotonBase @click="emit('cerrar')">Entendido</BotonBase>
    </template>
  </VentanaModal>
</template>
