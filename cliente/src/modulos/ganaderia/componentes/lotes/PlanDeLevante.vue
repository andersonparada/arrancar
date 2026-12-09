<script setup lang="ts">
import { computed } from 'vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { detallesDelPlan } from '../../composables/lotes/detalles-de-lote';
import { metaVencida } from '../../composables/lotes/plan-de-levante';
import { usarUnidadDePeso } from '../../composables/animales/usar-unidad-de-peso';
import type { Lote } from '../../servicios/lotes.api';

/**
 * Las metas del plan de levante y el tiempo que falta. El avance real (peso promedio y ganancia diaria contra la meta)
 * llega con los pesajes (GAN-5c): hasta entonces solo se ven las metas.
 */
const props = defineProps<{ lote: Lote; hoy: string }>();
const { unidad } = usarUnidadDePeso();
const detalles = computed(() => detallesDelPlan(props.lote, props.hoy, unidad.value));
const vencido = computed(() => metaVencida(props.lote, props.hoy));
</script>

<template>
  <TarjetaBase v-if="detalles.length">
    <div class="mb-3 flex items-center gap-2">
      <h2 class="font-semibold">Plan de levante</h2>
      <InsigniaBase v-if="vencido" tono="rojo">Pasó la fecha objetivo</InsigniaBase>
    </div>
    <dl class="grid grid-cols-2 gap-x-6 gap-y-3 lg:grid-cols-4">
      <div v-for="detalle in detalles" :key="detalle.etiqueta" class="min-w-0">
        <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
        <dd class="mt-0.5">{{ detalle.valor }}</dd>
      </div>
    </dl>
  </TarjetaBase>
</template>
