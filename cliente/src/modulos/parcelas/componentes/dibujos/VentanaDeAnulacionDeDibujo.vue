<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { DibujosDeLaFicha } from '../../composables/dibujos/usar-dibujos-de-parcela';

const props = defineProps<{ cambios: DibujosDeLaFicha['cambios'] }>();
const anulacion = props.cambios.anulacion;
const cerrar = () => (anulacion.value = null);
</script>

<template>
  <VentanaModal :abierta="anulacion !== null" titulo="Anular dibujo" @cerrar="cerrar">
    <form v-if="anulacion" id="form-anular-dibujo" class="space-y-4" @submit.prevent="cambios.anular">
      <p class="text-sm">No se borra: queda en el historial con su motivo y deja de verse en el plano.</p>
      <CampoTexto
        v-model="anulacion.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        :longitud-maxima="300"
        :error="cambios.erroresDeAnulacion.value.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="cerrar">Cancelar</BotonBase>
      <BotonBase tipo="submit" variante="peligro" form="form-anular-dibujo" :cargando="cambios.anulando.value">
        Anular dibujo
      </BotonBase>
    </template>
  </VentanaModal>
</template>
