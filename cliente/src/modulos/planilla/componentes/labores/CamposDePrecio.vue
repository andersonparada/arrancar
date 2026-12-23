<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDePrecio } from '../../composables/labores/edicion-de-precio';

defineProps<{
  fincas: { valor: string | null; texto: string }[];
  errores: Record<string, string>;
  pideMotivo: boolean;
}>();
const edicion = defineModel<EdicionDePrecio>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      v-if="fincas.length > 1"
      v-model="edicion.localidadId"
      etiqueta="Dónde"
      :opciones="fincas"
      :error="errores.localidadId"
    />
    <CampoTexto
      v-model="edicion.precio"
      :etiqueta="`Precio ${edicion.unidad} (Q)`"
      modo-de-entrada="decimal"
      autocompletar="off"
      requerido
      :error="errores.precio"
    />
    <CampoTexto
      v-model="edicion.vigenteDesde"
      tipo="date"
      etiqueta="Desde el día"
      requerido
      :error="errores.vigenteDesde"
    />
    <template v-if="pideMotivo">
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo de la rebaja"
        multilinea
        requerido
        :longitud-maxima="300"
        :error="errores.motivo"
      />
      <CampoTexto
        v-model="edicion.acuerdoFirmadoEn"
        tipo="date"
        etiqueta="Fecha del acuerdo firmado (si hay)"
        :error="errores.acuerdoFirmadoEn"
      />
    </template>
  </div>
</template>
