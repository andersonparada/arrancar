<script setup lang="ts">
import { CircleCheck } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { numeroDelPago } from '../../composables/pagos/detalles-de-pago';
import type { ResultadoDelPago } from '../../composables/pagos/enviar-pago';
import AvisosDelPago from './AvisosDelPago.vue';

/** Lo que quedó después de pagar: los pagos creados y los avisos del servidor, antes de seguir con otro pago. */
defineProps<{ resultado: ResultadoDelPago; planillaId: string; faltan: number }>();
const emit = defineEmits<{ seguir: [] }>();
</script>

<template>
  <div class="space-y-4" role="status">
    <TarjetaBase class="space-y-3">
      <h2 class="flex items-center gap-2 font-semibold text-campo-800 dark:text-campo-300">
        <CircleCheck class="size-5" aria-hidden="true" />
        {{ resultado.pagos.length === 1 ? 'Pago registrado' : `${resultado.pagos.length} pagos registrados` }}
      </h2>
      <ul class="flex flex-wrap gap-2 text-sm">
        <li v-for="pago in resultado.pagos" :key="pago.id">
          <RouterLink
            :to="{ name: 'planilla.pagos.ficha', params: { pagoId: pago.id } }"
            class="rounded-lg bg-tierra-100 px-3 py-2 font-medium underline-offset-2 hover:underline dark:bg-tierra-700"
          >
            Ver el pago {{ numeroDelPago(pago) }}
          </RouterLink>
        </li>
      </ul>
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        {{
          faltan
            ? faltan === 1
              ? 'Todavía falta pagar 1 recibo.'
              : `Todavía faltan por pagar ${faltan} recibos.`
            : 'Ya no quedan recibos por pagar en esta planilla.'
        }}
      </p>
      <div class="flex flex-wrap gap-2">
        <BotonBase v-if="faltan" @click="emit('seguir')">Pagar a los demás</BotonBase>
        <RouterLink
          :to="{ name: 'planilla.planillas.ficha', params: { planillaId } }"
          class="inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-medium ring-1 ring-tierra-200 dark:ring-tierra-700"
        >
          Volver a la planilla
        </RouterLink>
      </div>
    </TarjetaBase>
    <AvisosDelPago :avisos="resultado.avisos" />
  </div>
</template>
