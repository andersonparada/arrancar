<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { motivoSinReparto, repartirEnCuotas } from '../../composables/notas/reparto-de-cuotas';
import { TEXTOS_DE_TARJETA } from '../../textos-de-tarjeta';

/**
 * La casilla «En cuotas» de un cargo en una tarjeta de crédito: el número de cuotas y la vista del reparto. El cargo es
 * por el precio de la compra; el interés del emisor va aparte (V-10 del contador).
 */
const props = defineProps<{ monto: string | number; errores: Record<string, string> }>();
const enCuotas = defineModel<boolean>('enCuotas', { default: false });
const numeroDeCuotas = defineModel<string | number>('numeroDeCuotas', { default: '' });

const cuotas = computed(() => repartirEnCuotas(props.monto, numeroDeCuotas.value));
const motivo = computed(() => (enCuotas.value ? motivoSinReparto(props.monto, numeroDeCuotas.value) : null));
</script>

<template>
  <div class="space-y-3">
    <CampoInterruptor
      v-model="enCuotas"
      etiqueta="En cuotas"
      descripcion="El emisor cobra la compra en partes, una por corte."
    />
    <template v-if="enCuotas">
      <CampoTexto
        v-model="numeroDeCuotas"
        etiqueta="Número de cuotas"
        tipo="number"
        requerido
        :ayuda="TEXTOS_DE_TARJETA.interesDeLasCuotas"
        :error="errores.cuotas"
      />
      <p v-if="motivo" class="text-xs text-tierra-500" role="status">{{ motivo }}</p>
      <ol v-else class="space-y-1 text-sm" aria-label="Reparto de las cuotas">
        <li v-for="cuota in cuotas" :key="cuota.numero" class="flex justify-between gap-3">
          <span>Cuota {{ cuota.numero }} de {{ cuotas.length }}</span>
          <span class="tabular-nums">{{ formatearMonto(cuota.monto) }}</span>
        </li>
      </ol>
    </template>
  </div>
</template>
