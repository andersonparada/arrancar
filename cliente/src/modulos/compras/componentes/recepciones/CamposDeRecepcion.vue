<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { FormularioDeRecepcion } from '../../composables/recepciones/edicion-de-recepcion';
import type { PorRecibir } from '../../servicios/recepciones.api';

const props = defineProps<{ bodegas: PorRecibir['bodegas']; conBodega: boolean; errores: Record<string, string> }>();
const formulario = defineModel<FormularioDeRecepcion>({ required: true });
const opciones = computed(() => props.bodegas.map((b) => ({ valor: b.id, texto: b.nombre })));
</script>

<template>
  <TarjetaBase>
    <div class="flex flex-col gap-3">
      <CampoSelector
        v-if="conBodega"
        v-model="formulario.bodegaId"
        etiqueta="¿A qué bodega entra?"
        :opciones="opciones"
        :error="errores.bodegaId"
      />
      <CampoTexto v-model="formulario.fecha" etiqueta="Cuándo llegó" tipo="date" requerido :error="errores.fecha" />
      <CampoTexto v-model="formulario.recibio" etiqueta="Quién recibió" :longitud-maxima="150" />
      <CampoTexto v-model="formulario.numeroDeVale" etiqueta="Número de vale o envío" :longitud-maxima="60" />
      <CampoTexto v-model="formulario.observaciones" etiqueta="Observaciones" :longitud-maxima="500" />
    </div>
  </TarjetaBase>
</template>
