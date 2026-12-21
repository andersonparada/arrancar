<script setup lang="ts">
import AyudaAmpliada from '@/modulos/core/componentes/AyudaAmpliada.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { CAMPOS_EMPRESAS } from '../ayuda';

defineProps<{ errores: Record<string, string> }>();
const razonSocial = defineModel<string>('razonSocial', { required: true });
const nombreComercial = defineModel<string>('nombreComercial', { required: true });
</script>

<template>
  <fieldset class="space-y-4">
    <legend class="mb-2 text-sm font-semibold text-tierra-800 dark:text-tierra-100">Datos fiscales</legend>
    <CampoTexto
      v-model="razonSocial"
      etiqueta="Nombre o razón social"
      placeholder="Como aparece en su constancia del RTU"
      :error="errores.razonSocial"
    />
    <AyudaAmpliada
      :texto="CAMPOS_EMPRESAS.nombreORazonSocial.texto"
      :donde="CAMPOS_EMPRESAS.nombreORazonSocial.donde"
    />
    <CampoTexto
      v-model="nombreComercial"
      etiqueta="Nombre comercial"
      placeholder="Como lo conocen sus clientes"
      :error="errores.nombreComercial"
    />
  </fieldset>
</template>
