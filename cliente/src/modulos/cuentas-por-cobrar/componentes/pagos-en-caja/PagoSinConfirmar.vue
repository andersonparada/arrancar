<script setup lang="ts">
import { RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';

/** No llegó la respuesta del servidor: se reintenta con lo mismo, sin cambiar nada. */
defineProps<{ monto: string; enviando: boolean }>();
defineEmits<{ descartar: [] }>();
</script>

<template>
  <div
    class="sticky bottom-0 flex flex-col gap-3 rounded-xl bg-amber-50 p-3 shadow-lg ring-1 ring-amber-300 sm:flex-row sm:items-center sm:justify-between dark:bg-amber-950 dark:ring-amber-700"
    role="alert"
  >
    <p class="text-sm">
      <strong>No sabemos si el pago de {{ formatearMonto(monto) }} entró.</strong> Toque «Reintentar el pago»: se envía
      lo mismo y no se cobra dos veces.
    </p>
    <div class="flex gap-2">
      <BotonBase variante="secundario" :disabled="enviando" @click="$emit('descartar')">Dejarlo así</BotonBase>
      <BotonBase tipo="submit" :icono="RefreshCw" :cargando="enviando">Reintentar el pago</BotonBase>
    </div>
  </div>
</template>
