<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { detallesDeLaFicha, tituloDeSolicitud } from '../../composables/solicitudes/detalles-de-solicitud';
import type { Solicitud } from '../../servicios/solicitudes.api';

/** La historia de una solicitud: quién la pidió, quién aprobó, cuándo y cómo terminó. */
defineProps<{ solicitud: Solicitud | null }>();
defineEmits<{ cerrar: [] }>();
</script>

<template>
  <VentanaModal
    :abierta="!!solicitud"
    :titulo="solicitud ? tituloDeSolicitud(solicitud) : ''"
    @cerrar="$emit('cerrar')"
  >
    <DatosDelRegistro v-if="solicitud" :detalles="detallesDeLaFicha(solicitud)" />
    <template #pie>
      <BotonBase variante="secundario" @click="$emit('cerrar')">Cerrar</BotonBase>
    </template>
  </VentanaModal>
</template>
