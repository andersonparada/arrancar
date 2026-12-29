<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { textoDelCambio, tituloDeLoteConCostos } from '../../composables/costos/costos-por-poner-al-dia';
import type { PuestaAlDiaHecha } from '../../servicios/costos.api';

defineProps<{ puesta: PuestaAlDiaHecha | null; enviando: boolean; error?: string }>();
const emit = defineEmits<{ guardar: []; cerrar: [] }>();
const motivo = defineModel<string>({ required: true });
</script>

<template>
  <VentanaModal :abierta="puesta !== null" titulo="Deshacer la puesta al día" @cerrar="emit('cerrar')">
    <form id="deshacer-costos" novalidate @submit.prevent="emit('guardar')">
      <p v-if="puesta" class="mb-4 text-sm">
        {{ tituloDeLoteConCostos(puesta) }}: se quita el cambio de {{ textoDelCambio(puesta.monto) }} y vuelve a quedar
        por poner al día.
      </p>
      <CampoTexto
        :model-value="motivo"
        etiqueta="¿Por qué la deshace?"
        :error="error"
        :longitud-maxima="300"
        requerido
        @update:model-value="motivo = $event ?? ''"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase variante="peligro" :cargando="enviando" @click="emit('guardar')">Deshacer</BotonBase>
    </template>
  </VentanaModal>
</template>
