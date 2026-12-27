<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { usarRetenidoDeMas } from '../../composables/embargos/usar-retenido-de-mas';
import RetenidoDeMas from './RetenidoDeMas.vue';

/** Lo retenido de más de una orden, abierto desde «Retenciones». */
const props = defineProps<{ pantalla: ReturnType<typeof usarRetenidoDeMas> }>();
const { orden } = props.pantalla;
</script>

<template>
  <VentanaModal :abierta="orden !== null" titulo="Devolver lo retenido de más" ancha @cerrar="pantalla.cerrar">
    <div v-if="orden" class="space-y-3">
      <p class="text-sm font-semibold">{{ orden.persona }}</p>
      <RetenidoDeMas :pantalla="pantalla" />
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="pantalla.cerrar">Cerrar</BotonBase>
    </template>
  </VentanaModal>
</template>
