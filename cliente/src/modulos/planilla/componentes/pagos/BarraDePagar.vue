<script setup lang="ts">
import { HandCoins } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';

/** La barra fija del pago: a cuántos y cuánto, por qué no se pudo (sin desplazarse) y el botón «Pagar». */
defineProps<{
  personas: number;
  total: string;
  rechazo: string | null;
  enviando: boolean;
  /** `AAAA-MM-DD` del día de entrega que se puede guardar anotando hoy; vacío si no aplica. */
  diaDeEntrega?: string;
}>();
const emit = defineEmits<{ anotarHoy: [] }>();
</script>

<template>
  <div
    class="sticky bottom-0 z-20 space-y-2 rounded-2xl bg-white/95 p-3 ring-1 ring-tierra-200 backdrop-blur dark:bg-tierra-900/95 dark:ring-tierra-700"
  >
    <p
      v-if="rechazo"
      id="rechazo-del-pago"
      class="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900 ring-1 ring-red-300 dark:bg-red-950/30 dark:text-red-100 dark:ring-red-700"
      role="alert"
    >
      {{ rechazo }}
    </p>
    <BotonBase v-if="rechazo && diaDeEntrega" variante="secundario" :cargando="enviando" @click="emit('anotarHoy')">
      Anotarlo hoy y guardar que se entregó el {{ formatearFecha(diaDeEntrega) }}
    </BotonBase>
    <div class="flex items-center justify-between gap-3">
      <p class="min-w-0 text-sm" aria-live="polite">
        <strong>{{ personas }}</strong> {{ personas === 1 ? 'persona' : 'personas' }}
        <template v-if="total"
          >· <strong>{{ total }}</strong></template
        >
      </p>
      <BotonBase
        tipo="submit"
        form="form-pago"
        :icono="HandCoins"
        :cargando="enviando"
        :aria-describedby="rechazo ? 'rechazo-del-pago' : undefined"
        >Pagar</BotonBase
      >
    </div>
  </div>
</template>
