<script setup lang="ts">
import { AlertTriangle, CheckCircle2, Clock, Loader2 } from 'lucide-vue-next';
import type { MensajeDeFactura } from '../../composables/factura-electronica/mensajes-de-factura';

/** En qué va la factura, anunciado a lectores de pantalla, y la frase para el cliente. */
defineProps<{ mensaje: MensajeDeFactura; esperando?: boolean; practica?: boolean }>();
const CAJAS = {
  campo: 'bg-campo-100 text-campo-900 dark:bg-campo-900 dark:text-campo-100',
  trigo: 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100',
  tierra: 'bg-tierra-100 text-tierra-900 dark:bg-tierra-800 dark:text-tierra-100',
  rojo: 'bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-200',
};
const ICONOS = { campo: CheckCircle2, trigo: AlertTriangle, tierra: Clock, rojo: AlertTriangle };
</script>

<template>
  <div role="status" class="space-y-2 rounded-lg p-4 text-sm" :class="CAJAS[mensaje.tono]">
    <p class="flex items-center gap-2 text-lg font-semibold">
      <Loader2 v-if="esperando" class="size-5 shrink-0 animate-spin" aria-hidden="true" />
      <component :is="ICONOS[mensaje.tono]" v-else class="size-5 shrink-0" aria-hidden="true" />
      {{ mensaje.titulo }}
    </p>
    <p v-if="mensaje.detalle" class="break-words">{{ mensaje.detalle }}</p>
    <p v-if="mensaje.paraElCliente" class="font-medium">{{ mensaje.paraElCliente }}</p>
    <p v-if="practica" class="font-semibold">PRÁCTICA: sin validez fiscal.</p>
  </div>
</template>
