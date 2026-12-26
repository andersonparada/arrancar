<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { AVISO_DE_CONTRASENA, textoDeLaAutorizacion } from '../../composables/retenciones/detalles-del-pago';
import type { SenalesDelPago } from '../../servicios/retenciones.tipos';

/** Quiénes hicieron posible el pago: solo informa, para revisar que fueron personas distintas. */
defineProps<{ senales: SenalesDelPago }>();
</script>

<template>
  <TarjetaBase class="space-y-2 text-sm">
    <h2 class="font-semibold">Quiénes intervinieron</h2>
    <p>Registró la orden: {{ senales.registroLaOrden ?? 'no consta' }}</p>
    <p>Pagó: {{ senales.pagadoPor ?? 'no consta' }}</p>
    <div v-for="(senal, indice) in senales.autorizaciones" :key="indice">
      <p class="wrap-break-word">{{ textoDeLaAutorizacion(senal) }}</p>
      <p v-if="senal.contrasenaPuestaPorOtro" class="text-amber-800 dark:text-amber-200">{{ AVISO_DE_CONTRASENA }}</p>
    </div>
  </TarjetaBase>
</template>
