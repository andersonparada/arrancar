<script setup lang="ts">
import { ClipboardCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { textoDeCantidad } from '../../composables/retenciones/datos-de-retenciones';
import { SELECCION_DE_RETENCIONES as textos } from '../../textos-de-retenciones';

/** Lo marcado para una constancia: cuántas retenciones, cuánto suman y el botón para registrarla. */
defineProps<{ marcadas: number; total: string }>();
defineEmits<{ registrar: []; limpiar: [] }>();
</script>

<template>
  <div
    v-permiso="'libro-de-ventas.retenciones.constancias'"
    class="sticky bottom-2 z-10 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-3 shadow-lg ring-1 ring-tierra-200 dark:bg-tierra-800 dark:ring-tierra-600"
  >
    <p v-if="marcadas > 0" class="text-sm" role="status">
      <strong>{{ textoDeCantidad(marcadas, 'retención marcada', 'retenciones marcadas') }}</strong>
      por {{ formatearMonto(total) }}
    </p>
    <p v-else class="text-sm text-tierra-600 dark:text-tierra-300">{{ textos.sinMarcar }}</p>
    <div v-if="marcadas > 0" class="flex flex-wrap gap-2">
      <BotonBase variante="fantasma" @click="$emit('limpiar')">{{ textos.quitarMarcas }}</BotonBase>
      <BotonBase :icono="ClipboardCheck" @click="$emit('registrar')">{{ textos.registrar }}</BotonBase>
    </div>
  </div>
</template>
