<script setup lang="ts">
import { computed, watch } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { admitePeriodo13, type PartidaEnFormulario } from '../composables/edicion-de-partida';
import { OPCIONES_DE_TIPO_DE_PARTIDA } from '../composables/opciones-de-cuenta';

/** El encabezado de la partida: tipo, fecha, glosa y respaldo. */
defineProps<{ errores: Record<string, string> }>();
const partida = defineModel<PartidaEnFormulario>({ required: true });
const puedeSerDeCierre = computed(() => admitePeriodo13(partida.value.tipo, partida.value.fecha));
watch(puedeSerDeCierre, (puede) => {
  if (!puede) partida.value.periodo13 = false;
});
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <CampoSelector
      v-model="partida.tipo"
      etiqueta="Tipo"
      requerido
      :opciones="OPCIONES_DE_TIPO_DE_PARTIDA"
      :error="errores.tipo"
    />
    <CampoTexto v-model="partida.fecha" etiqueta="Fecha" tipo="date" requerido :error="errores.fecha" />
    <CampoInterruptor
      v-if="puedeSerDeCierre"
      v-model="partida.periodo13"
      etiqueta="Período 13 (cierre del ejercicio)"
      descripcion="Solo para ajustes, cierres y correcciones del 31 de diciembre."
      class="sm:col-span-2"
    />
    <CampoTexto
      v-model="partida.glosa"
      etiqueta="Glosa"
      multilinea
      requerido
      contar
      :longitud-maxima="500"
      placeholder="Qué se registra y por qué"
      :error="errores.glosa"
      class="sm:col-span-2"
    />
    <CampoTexto
      v-model="partida.referenciaDeRespaldo"
      etiqueta="Documento de respaldo"
      :longitud-maxima="150"
      placeholder="Ej.: Contrato de arrendamiento del 3/1/2026"
      ayuda="Qué documento respalda esta partida. También puede adjuntar el PDF o la foto desde su ficha."
      :error="errores.referenciaDeRespaldo"
      class="sm:col-span-2"
    />
  </div>
</template>
