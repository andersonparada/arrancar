<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';

defineProps<{ abierta: boolean; error?: string; enviando: boolean }>();
const motivo = defineModel<string>({ required: true });
defineEmits<{ guardar: []; cerrar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Registrar en su mes" @cerrar="$emit('cerrar')">
    <form id="formulario-de-mes" class="space-y-4" novalidate @submit.prevent="$emit('guardar')">
      <p class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
        La factura está certificada y su mes ya se declaró. Se anota en ese mes, no en otro:
        <strong>después tiene que rectificar la declaración.</strong>
      </p>
      <CampoTexto
        v-model="motivo"
        etiqueta="Motivo"
        :error="error"
        :longitud-maxima="300"
        contar
        multilinea
        requerido
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="$emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="formulario-de-mes" :cargando="enviando">Registrar en su mes</BotonBase>
    </template>
  </VentanaModal>
</template>
