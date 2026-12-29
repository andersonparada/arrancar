<script setup lang="ts">
import { BookCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { RevisionDelAnio } from '../../servicios/ejercicios.api';
import ComoTerminoElAnio from './ComoTerminoElAnio.vue';
import LoQueFalta from './LoQueFalta.vue';
import PartidasDelCierre from './PartidasDelCierre.vue';

/** Un año abierto ya revisado: las tres partes, el motivo si se pide y el botón de cerrar. */
defineProps<{
  revision: RevisionDelAnio;
  puedeCerrar: boolean;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const motivo = defineModel<string>('motivo', { required: true });
const emit = defineEmits<{ cerrar: []; revisar: [] }>();
</script>

<template>
  <LoQueFalta
    :ejercicio="revision.ejercicio"
    :faltantes="revision.faltantes"
    :hallazgos="revision.hallazgos"
    :ve-avisos="!!revision.huella"
  />
  <template v-if="revision.cifras.length">
    <ComoTerminoElAnio :revision="revision" />
    <PartidasDelCierre :partidas="revision.partidas" />
  </template>
  <p v-if="!revision.huella" class="text-sm" role="note">
    Para ver las cifras y cerrar el año se necesita además el permiso de ver los reportes contables.
  </p>
  <form class="space-y-3" novalidate @submit.prevent="emit('cerrar')">
    <CampoTexto
      v-if="revision.exigeMotivo && !revision.faltantes.length"
      v-model="motivo"
      etiqueta="Motivo para cerrar con estos avisos"
      requerido
      multilinea
      contar
      :longitud-maxima="500"
      ayuda="Qué se decidió hacer con lo marcado en rojo; queda guardado con el cierre."
      :error="errores.motivo"
    />
    <div class="flex flex-col gap-2 sm:flex-row sm:justify-end">
      <BotonBase variante="secundario" @click="emit('revisar')">Volver a revisar</BotonBase>
      <span v-permiso="'contabilidad.ejercicios.cerrar'" class="contents">
        <BotonBase tipo="submit" :icono="BookCheck" :cargando="enviando" :deshabilitado="!puedeCerrar">
          Cerrar el año
        </BotonBase>
      </span>
    </div>
  </form>
</template>
