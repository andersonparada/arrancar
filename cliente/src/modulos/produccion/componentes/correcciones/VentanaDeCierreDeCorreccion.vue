<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { FormaDeCerrar } from '../../composables/correcciones/usar-decision-de-correccion';

/** El motivo de rechazar o retirar una corrección. */
const props = defineProps<{ forma: FormaDeCerrar | null; enviando: boolean; error?: string }>();
const emit = defineEmits<{ cerrar: []; confirmar: [motivo: string] }>();
const motivo = ref('');
const rechaza = computed(() => props.forma === 'rechazar');
watch(
  () => props.forma,
  () => (motivo.value = ''),
);
</script>

<template>
  <VentanaModal
    :abierta="forma !== null"
    :titulo="rechaza ? 'Rechazar la corrección' : 'Retirar la corrección'"
    @cerrar="emit('cerrar')"
  >
    <form id="cerrar-correccion" novalidate @submit.prevent="emit('confirmar', motivo.trim())">
      <p class="mb-4 text-sm">El lote queda como está anotado.</p>
      <CampoTexto
        :model-value="motivo"
        :etiqueta="rechaza ? '¿Por qué la rechaza?' : '¿Por qué la retira?'"
        :longitud-maxima="300"
        requerido
        :error="error"
        @update:model-value="motivo = $event ?? ''"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="cerrar-correccion"
        variante="peligro"
        :cargando="enviando"
        :deshabilitado="!motivo.trim()"
      >
        {{ rechaza ? 'Rechazar' : 'Retirar' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
