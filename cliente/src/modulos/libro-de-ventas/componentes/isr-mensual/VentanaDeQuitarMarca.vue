<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { MAXIMO_DEL_MOTIVO } from '../../composables/libro/datos-de-emisiones';
import { VENTANA_DE_QUITAR_MARCA as textos } from '../../textos-del-isr';

/** Pide el motivo para quitar la marca de pagado (queda en la auditoría). */
defineProps<{ abierta: boolean; periodo: string; enviando: boolean; errores: Record<string, string> }>();
const motivo = defineModel<string>('motivo', { required: true });
defineEmits<{ guardar: []; cerrar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="textos.titulo" @cerrar="$emit('cerrar')">
    <form id="quitar-marca-isr" class="flex flex-col gap-4" @submit.prevent="$emit('guardar')">
      <p class="text-sm">
        Se quitará la marca de pagado de <strong>{{ periodo }}</strong
        >. {{ textos.explicacion }}
      </p>
      <CampoTexto
        v-model="motivo"
        :etiqueta="textos.motivo"
        :error="errores.motivo"
        :longitud-maxima="MAXIMO_DEL_MOTIVO"
        multilinea
        requerido
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" :deshabilitado="enviando" @click="$emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="quitar-marca-isr" variante="peligro" :cargando="enviando">
        {{ textos.confirmar }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
