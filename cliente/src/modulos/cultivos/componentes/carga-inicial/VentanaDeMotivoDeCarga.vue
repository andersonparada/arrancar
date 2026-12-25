<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';

/** Deshacer algo de la carga inicial: dice lo que pasa y pide el motivo. */
defineProps<{
  titulo: string;
  mensaje: string;
  boton: string;
  ayuda: string;
  error?: string;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<{ abierta: boolean; motivo: string }>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="titulo" @cerrar="emit('cerrar')">
    <form id="form-motivo-de-carga" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm">{{ mensaje }}</p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        contar
        :longitud-maxima="300"
        :ayuda="ayuda"
        :error="error"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No hacer nada</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="form-motivo-de-carga" :cargando="enviando">
        {{ boton }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
