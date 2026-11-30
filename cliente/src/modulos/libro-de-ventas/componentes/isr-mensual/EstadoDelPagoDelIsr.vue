<script setup lang="ts">
import { CircleCheck, Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { IsrMensual } from '../../servicios/isr-mensual.api';
import { ESTADO_DEL_PAGO as textos } from '../../textos-del-isr';

/** Si el mes ya se pagó o no, y las acciones para marcarlo o quitar la marca (cada una con su permiso). */
defineProps<{ isr: IsrMensual; hayQuePagar: boolean }>();
defineEmits<{ marcar: []; quitar: [] }>();
</script>

<template>
  <section
    class="my-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700"
    aria-label="Pago del mes"
  >
    <div v-if="isr.pagado" class="min-w-0">
      <p class="flex items-center gap-2 font-medium text-campo-800 dark:text-campo-300">
        <CircleCheck class="size-5 shrink-0" aria-hidden="true" />
        Pagado el {{ formatearFecha(isr.pagado.pagadoEn) }}
      </p>
      <p v-if="isr.pagado.numeroDeFormulario" class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ textos.formulario }} {{ isr.pagado.numeroDeFormulario }}
      </p>
    </div>
    <div v-else class="min-w-0">
      <p class="font-medium">{{ textos.pendiente }}</p>
      <p v-if="hayQuePagar" class="text-sm text-tierra-600 dark:text-tierra-300">{{ textos.pendienteAyuda }}</p>
    </div>
    <BotonBase
      v-if="isr.pagado"
      v-permiso="'libro-de-ventas.isr-mensual.pagar'"
      variante="secundario"
      :icono="Undo2"
      @click="$emit('quitar')"
    >
      {{ textos.quitar }}
    </BotonBase>
    <BotonBase
      v-else-if="hayQuePagar"
      v-permiso="'libro-de-ventas.isr-mensual.pagar'"
      :icono="CircleCheck"
      @click="$emit('marcar')"
    >
      {{ textos.marcar }}
    </BotonBase>
  </section>
</template>
