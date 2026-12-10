<script setup lang="ts">
import { Info } from 'lucide-vue-next';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import ParcelasDelRegistro from '../siembra/ParcelasDelRegistro.vue';

/** La pestaña Resumen del ciclo: lo que falta hacer, sus datos y sus parcelas con el área de cada una. */
defineProps<{
  avisos: string[];
  detalles: DetalleDeRegistro[];
  parcelas: { clave: string; codigo: string; nombre: string; area: string; detalle?: string }[];
}>();
</script>

<template>
  <div class="space-y-4">
    <ul v-if="avisos.length" class="space-y-2" aria-label="Avisos del ciclo">
      <li
        v-for="aviso in avisos"
        :key="aviso"
        class="flex items-start gap-2 rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
      >
        <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span class="min-w-0 wrap-break-word">{{ aviso }}</span>
      </li>
    </ul>
    <DatosDelRegistro :detalles="detalles" />
    <ParcelasDelRegistro titulo="Parcelas sembradas" :parcelas="parcelas" />
  </div>
</template>
