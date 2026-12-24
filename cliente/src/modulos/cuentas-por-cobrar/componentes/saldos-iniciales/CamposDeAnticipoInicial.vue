<script setup lang="ts" generic="T extends CamposDeAnticipoInicial">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  AYUDA_DE_ANTICIPO_INICIAL,
  OPCIONES_DE_ANTICIPO,
  type CamposDeAnticipoInicial,
} from '../../composables/saldos-iniciales/anticipo-de-saldo-inicial';

/** «¿Es un anticipo?» de un saldo a favor: el de un servicio lleva su fecha pactada y, si lo hubo, su recibo. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<T>({ required: true });
</script>

<template>
  <fieldset class="grid gap-4 sm:col-span-2 sm:grid-cols-2">
    <CampoSelector
      v-model="edicion.anticipoDe"
      etiqueta="¿Es un anticipo?"
      :opciones="OPCIONES_DE_ANTICIPO"
      requerido
      :error="errores.anticipoDe"
    />
    <template v-if="edicion.anticipoDe === 'servicio'">
      <CampoTexto
        v-model="edicion.fechaPactadaDePrestacion"
        etiqueta="Fecha pactada del servicio"
        tipo="date"
        requerido
        :error="errores.fechaPactadaDePrestacion"
      />
      <CampoTexto
        v-model="edicion.autorizacionDelAnticipo"
        etiqueta="Autorización del recibo de anticipo"
        ayuda="Solo si entregó recibo de anticipo: escriba también su serie y número."
        sin-correccion
        :error="errores.autorizacionDelAnticipo"
      />
      <CampoTexto
        v-model="edicion.serieDelAnticipo"
        etiqueta="Serie del recibo de anticipo"
        sin-correccion
        :longitud-maxima="30"
        :error="errores.serieDelAnticipo"
      />
      <CampoTexto
        v-model="edicion.numeroDelAnticipo"
        etiqueta="Número del recibo de anticipo"
        sin-correccion
        :longitud-maxima="30"
        :error="errores.numeroDelAnticipo"
      />
    </template>
    <ul class="space-y-1 text-sm text-tierra-600 sm:col-span-2 dark:text-tierra-300">
      <li v-for="ayuda in AYUDA_DE_ANTICIPO_INICIAL" :key="ayuda">{{ ayuda }}</li>
    </ul>
  </fieldset>
</template>
