<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';

/**
 * Anota la referencia que dio el banco al ejecutar una nota de débito o una transferencia aprobada. Es la
 * confirmación de que el pago se hizo de verdad.
 */
defineProps<{ abierta: boolean; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; confirmar: [] }>();
const referencia = defineModel<string>('referencia', { required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Referencia del banco" @cerrar="emit('cerrar')">
    <form id="form-de-referencia" class="space-y-4" @submit.prevent="emit('confirmar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Escriba la referencia que el banco dio al hacer el pago (número de boleta, de autorización o de transferencia).
        Se guarda en el movimiento y confirma que el pago se hizo.
      </p>
      <CampoTexto
        v-model="referencia"
        etiqueta="Referencia del banco"
        requerido
        :error="errores.referencia ?? errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-referencia" :cargando="enviando">Guardar referencia</BotonBase>
    </template>
  </VentanaModal>
</template>
