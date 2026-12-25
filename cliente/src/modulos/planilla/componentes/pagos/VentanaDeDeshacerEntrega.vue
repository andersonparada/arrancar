<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { preguntaDeDeshacer, type EdicionDeDeshacerEntrega } from '../../composables/pagos/deshacer-entrega';

/** Deshacer una entrega de efectivo marcada por error: dice qué pasa y pide el motivo. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeDeshacerEntrega>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Deshacer entrega" @cerrar="emit('cerrar')">
    <form id="form-deshacer-entrega" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">{{ preguntaDeDeshacer(edicion) }}</p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        :longitud-maxima="300"
        :error="errores.motivo"
        ayuda="Quedará en la bitácora. Por ejemplo: la persona no llegó a recibirlo."
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No deshacer</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="form-deshacer-entrega" :cargando="enviando">
        Deshacer entrega
      </BotonBase>
    </template>
  </VentanaModal>
</template>
