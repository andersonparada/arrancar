<script setup lang="ts">
import { AL_EMITIR } from '../../composables/cobros/usar-reimpresion';
import { onMounted, ref } from 'vue';
import { CircleCheck, Plus, Printer } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { PagoEnCaja } from '../../servicios/tipos-de-pagos-en-caja';
import AvisosDelCobro from '../cobros/AvisosDelCobro.vue';

/** El pago ya registrado: sus recibos (uno o dos), los avisos y un botón que los imprime juntos. */
defineProps<{ pago: PagoEnCaja }>();
defineEmits<{ otro: [] }>();
const raiz = ref<HTMLElement | null>(null);
onMounted(() => raiz.value?.querySelector('a')?.focus());
</script>

<template>
  <div ref="raiz" class="space-y-4">
    <div class="flex items-start gap-3" role="status">
      <CircleCheck class="mt-0.5 size-6 shrink-0 text-campo-700 dark:text-campo-300" aria-hidden="true" />
      <p class="font-medium">Pago recibido de {{ pago.recibos[0]?.clienteNombre }}.</p>
    </div>
    <TarjetaBase>
      <ul class="space-y-2 text-sm">
        <li v-for="recibo in pago.recibos" :key="recibo.cobroId" class="flex flex-wrap justify-between gap-2">
          <span>{{ recibo.titulo }} No. {{ recibo.numeroImpreso ?? 's/n' }}</span>
          <strong class="tabular-nums">{{ formatearMonto(recibo.monto) }}</strong>
        </li>
      </ul>
    </TarjetaBase>
    <AvisosDelCobro :avisos="pago.avisos" titulo="Revise estos avisos" />
    <div class="flex flex-col gap-2 sm:flex-row sm:justify-end">
      <RouterLink
        v-if="pago.recibos[0]"
        :to="{
          name: 'cuentas-por-cobrar.cobro-en-caja.recibos',
          params: { cobroId: pago.recibos[0].cobroId },
          query: AL_EMITIR,
        }"
        class="inline-flex items-center justify-center gap-2 rounded-lg bg-campo-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-campo-800 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:bg-campo-600"
      >
        <Printer class="size-4" aria-hidden="true" />
        {{ pago.recibos.length > 1 ? 'Imprimir los dos recibos' : 'Imprimir el recibo' }}
      </RouterLink>
      <BotonBase variante="secundario" :icono="Plus" @click="$emit('otro')">Cobrar a otro cliente</BotonBase>
    </div>
  </div>
</template>
