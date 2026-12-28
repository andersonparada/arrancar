<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeAplicacion } from '../../composables/sanidad/edicion-de-aplicacion';
import { sinRetiroEnLaEtiqueta } from '../../composables/sanidad/retiro-de-etiqueta';

/** Los días de retiro de la etiqueta; fuera de bovinos y búfalos hay que escribirlos. */
defineProps<{ errores: Record<string, string>; conEtiqueta?: boolean; sinLeche?: boolean; conHuevos?: boolean }>();
const edicion = defineModel<EdicionDeAplicacion>({ required: true });
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <CampoTexto
      v-if="!sinLeche"
      v-model="edicion.diasDeRetiroDeLeche"
      etiqueta="Días de retiro de leche"
      modo-de-entrada="numeric"
      :ayuda="
        conEtiqueta
          ? 'Fuera de bovinos y búfalos escriba los que dice la etiqueta.'
          : 'Vacío: los del producto. Si la etiqueta dice otra cosa, escríbala.'
      "
      :error="errores.diasDeRetiroDeLeche"
    />
    <CampoTexto
      v-model="edicion.diasDeRetiroDeCarne"
      etiqueta="Días de retiro de carne"
      modo-de-entrada="numeric"
      :error="errores.diasDeRetiroDeCarne"
    />
    <CampoTexto
      v-if="conHuevos"
      v-model="edicion.diasDeRetiroDeHuevos"
      etiqueta="Días de retiro de huevos"
      modo-de-entrada="numeric"
      ayuda="Los de la etiqueta. Si la etiqueta lo prohíbe en ponedoras, consulte a su veterinario y escriba los días que él indique."
      :error="errores.diasDeRetiroDeHuevos"
    />
    <BotonBase
      v-if="conHuevos"
      variante="secundario"
      class="self-center"
      @click="edicion = sinRetiroEnLaEtiqueta(edicion, !!sinLeche)"
    >
      La etiqueta no pide retiro
    </BotonBase>
  </div>
</template>
