<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { MAXIMO_DEL_MOTIVO } from '../../composables/libro/datos-de-emisiones';
import { VENTANA_DE_FESP_A_PERSONA_JURIDICA as textos } from '../../textos-de-documentos';

/** Pide el motivo para registrar una factura especial recibida siendo persona jurídica (queda en la auditoría). */
defineProps<{ abierta: boolean; enviando: boolean; error: string | null }>();
const motivo = defineModel<string>('motivo', { required: true });
defineEmits<{ confirmar: []; cerrar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="textos.titulo" @cerrar="$emit('cerrar')">
    <form id="confirmar-fesp" class="flex flex-col gap-4" @submit.prevent="$emit('confirmar')">
      <p class="text-sm">{{ textos.explicacion }}</p>
      <CampoTexto
        v-model="motivo"
        :etiqueta="textos.motivo"
        :error="error ?? undefined"
        :longitud-maxima="MAXIMO_DEL_MOTIVO"
        multilinea
        requerido
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" :deshabilitado="enviando" @click="$emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="confirmar-fesp" :cargando="enviando">{{ textos.confirmar }}</BotonBase>
    </template>
  </VentanaModal>
</template>
