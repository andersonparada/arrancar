<script setup lang="ts">
import { FileCheck, FileSearch, FileSpreadsheet, ListOrdered } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { VENTANA_DEL_LIBRO as textos } from '../../textos-del-libro';

/**
 * Excel, borrador sin folios, emisión con folios y corrección del último folio; cada una con su permiso. En un libro
 * auxiliar no hay emisión: el borrador se ofrece como «Bajar PDF auxiliar» y «Emitir» no aparece.
 */
defineProps<{ ocupado: boolean; auxiliar?: boolean }>();
defineEmits<{ exportar: []; borrador: []; emitir: []; corregirFolio: [] }>();
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <BotonBase
      v-permiso="'libro-de-ventas.libro.exportar'"
      variante="secundario"
      :icono="FileSpreadsheet"
      :deshabilitado="ocupado"
      @click="$emit('exportar')"
    >
      {{ textos.exportar }}
    </BotonBase>
    <BotonBase
      v-permiso="'libro-de-ventas.libro.ver'"
      variante="secundario"
      :icono="FileSearch"
      :deshabilitado="ocupado"
      :title="auxiliar ? textos.borradorAuxiliarAyuda : textos.borradorAyuda"
      @click="$emit('borrador')"
    >
      {{ auxiliar ? textos.borradorAuxiliar : textos.borrador }}
    </BotonBase>
    <BotonBase v-if="!auxiliar" v-permiso="'libro-de-ventas.libro.emitir'" :icono="FileCheck" @click="$emit('emitir')">
      {{ textos.emitir }}
    </BotonBase>
    <BotonBase
      v-permiso="'libro-de-ventas.libro.emitir'"
      variante="fantasma"
      :icono="ListOrdered"
      @click="$emit('corregirFolio')"
    >
      {{ textos.corregirFolio }}
    </BotonBase>
  </div>
</template>
