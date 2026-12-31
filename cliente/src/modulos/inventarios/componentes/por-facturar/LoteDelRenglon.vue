<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeRenglonLlegado } from '../../composables/por-facturar/edicion-de-me-llego';

/** El lote de lo que llegó: uno que ya está en el artículo, o el que viene en la etiqueta. */
defineProps<{
  lotes: OpcionDeRegistro[];
  pideVencimiento: boolean;
  errores: { lote?: string; codigo?: string; vence?: string };
}>();
const renglon = defineModel<EdicionDeRenglonLlegado>({ required: true });
</script>

<template>
  <div class="space-y-3">
    <CampoInterruptor v-model="renglon.conLoteNuevo" etiqueta="Es un lote nuevo" />
    <div v-if="renglon.conLoteNuevo" class="grid gap-3 sm:grid-cols-2">
      <CampoTexto
        v-model="renglon.loteCodigo"
        etiqueta="Lote (viene en la etiqueta)"
        sin-correccion
        requerido
        :error="errores.codigo"
      />
      <CampoTexto
        v-model="renglon.loteVencimiento"
        etiqueta="Vence"
        tipo="date"
        :requerido="pideVencimiento"
        :error="errores.vence"
      />
    </div>
    <CampoSelector v-else v-model="renglon.loteId" etiqueta="Lote" :opciones="lotes" requerido :error="errores.lote" />
  </div>
</template>
