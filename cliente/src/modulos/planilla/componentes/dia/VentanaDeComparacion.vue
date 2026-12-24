<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { DiaGuardado } from '../../servicios/dias-de-cuadrilla.tipos';
import ResumenDelDia from './ResumenDelDia.vue';

/** «Abrir y comparar»: lo guardado, sin tocar lo que se estaba escribiendo. */
defineProps<{ dia: DiaGuardado | null }>();
defineEmits<{ cerrar: []; corregir: [] }>();
</script>

<template>
  <VentanaModal :abierta="!!dia" titulo="Así quedó guardado" enfocar-titulo @cerrar="$emit('cerrar')">
    <div v-if="dia" class="space-y-3">
      <ResumenDelDia :dia="dia" />
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Si lo abre para corregirlo, lo que escribió se reemplaza por lo guardado.
      </p>
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="$emit('cerrar')">Volver a lo mío</BotonBase>
      <BotonBase @click="$emit('corregir')">Abrir para corregirlo</BotonBase>
    </template>
  </VentanaModal>
</template>
