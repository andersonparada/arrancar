<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  AYUDA_DE_DOCUMENTO_DE_ANULADO,
  NOMBRES_DE_CONSTANCIA,
} from '../../composables/descuentos/constancia-de-descuento';
import type { EdicionDeConstancia } from '../../composables/descuentos/constancia-de-descuento';
import type { TipoDeConstancia } from '../../servicios/descuentos.tipos';

/** El papel que pide una cuota sindical o un descuento voluntario: basta su número o su fecha. */
defineProps<{ errores: Record<string, string>; tipo: TipoDeConstancia }>();
const edicion = defineModel<EdicionDeConstancia & { copiaDeAnulado?: boolean }>({ required: true });
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-semibold">{{ NOMBRES_DE_CONSTANCIA[tipo] }}</legend>
    <p class="text-xs text-tierra-600 dark:text-tierra-300">
      Obligatorio: anote el número o la fecha del documento y guárdelo en su archivo.
    </p>
    <div class="grid gap-3 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.constanciaNumero"
        etiqueta="Número del documento"
        :longitud-maxima="60"
        :error="errores.constanciaNumero"
      />
      <CampoTexto
        v-model="edicion.constanciaFecha"
        etiqueta="Fecha del documento"
        tipo="date"
        :error="errores.constanciaFecha"
      />
    </div>
    <p v-if="edicion.copiaDeAnulado" class="text-sm text-tierra-700 dark:text-tierra-200" role="note">
      {{ AYUDA_DE_DOCUMENTO_DE_ANULADO }}
    </p>
  </fieldset>
</template>
