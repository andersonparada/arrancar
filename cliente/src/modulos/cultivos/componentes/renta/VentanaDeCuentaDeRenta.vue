<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import AvisosDelPaso from '../cierres/AvisosDelPaso.vue';

/** Tras anotar una renta en porcentaje: de dónde sale lo que le toca al contrato, para leerlo con calma. */
defineProps<{ avisos: ReadonlyArray<{ codigo: string; mensaje: string }> }>();
const emit = defineEmits<{ cerrar: [] }>();
</script>

<template>
  <VentanaModal
    :abierta="avisos.length > 0"
    titulo="Cuenta de la renta anotada"
    enfocar-titulo
    @cerrar="emit('cerrar')"
  >
    <AvisosDelPaso :avisos="avisos" />
    <template #pie>
      <BotonBase @click="emit('cerrar')">Entendido</BotonBase>
    </template>
  </VentanaModal>
</template>
